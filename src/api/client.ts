import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ConvexReactClient } from 'convex/react';
import { ConvexError } from 'convex/values';
import { makeFunctionReference, type DefaultFunctionArgs, type FunctionReference } from 'convex/server';
import type { ConvexAuthApi, TokenStorage } from '@convex-dev/auth/react';
import type { ChatMessage, NewRequest, RegistrationRecord, StudentRecord, SupportRequest, VoiceNote } from './schema';

/*
 * The only place the app talks to the backend (pwd-giv-backend, on Convex). It calls the same functions as the
 * student web portal (pwd-frontend), with the same types (./schema.ts is a copy of the shared contract).
 *
 *   EXPO_PUBLIC_CONVEX_URL   the Convex deployment, e.g. https://happy-animal-123.convex.cloud
 *   EXPO_PUBLIC_PORTAL_URL   the student web portal, for the parts of registration done on the web
 *
 * Sign-in is Convex Auth (Student ID and password today; KNUST single sign-on later). The session is kept in the
 * phone's secure storage (Keychain / Keystore), so the student stays signed in.
 */
export const CONVEX_URL = (process.env.EXPO_PUBLIC_CONVEX_URL || 'http://127.0.0.1:3210').replace(/\/+$/, '');
export const PORTAL_URL = (process.env.EXPO_PUBLIC_PORTAL_URL || 'http://localhost:5173').replace(/\/+$/, '');

/** One client for the whole app: queries, live subscriptions and sign-in all go through it. */
export const convex = new ConvexReactClient(CONVEX_URL, { unsavedChangesWarning: false });

/** Secure storage on phones; the browser's storage when the app runs on the web (development and testing). */
export const tokenStorage: TokenStorage =
  Platform.OS === 'web'
    ? {
        getItem: (k) => globalThis.localStorage?.getItem(k) ?? null,
        setItem: (k, v) => globalThis.localStorage?.setItem(k, v),
        removeItem: (k) => globalThis.localStorage?.removeItem(k),
      }
    : {
        // SecureStore keys may only contain letters, digits, ".", "-" and "_".
        getItem: (k) => SecureStore.getItemAsync(k.replace(/[^\w.-]/g, '_')),
        setItem: (k, v) => SecureStore.setItemAsync(k.replace(/[^\w.-]/g, '_'), v),
        removeItem: (k) => SecureStore.deleteItemAsync(k.replace(/[^\w.-]/g, '_')),
      };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const q = <Args extends DefaultFunctionArgs, Result>(name: string) => makeFunctionReference<'query', Args, Result>(name);
const m = <Args extends DefaultFunctionArgs, Result>(name: string) => makeFunctionReference<'mutation', Args, Result>(name);
const a = <Args extends DefaultFunctionArgs, Result>(name: string) => makeFunctionReference<'action', Args, Result>(name);
type None = Record<string, never>;

/** The Convex Auth functions the provider needs. */
export const authApi: ConvexAuthApi = {
  refreshSession: makeFunctionReference<'mutation'>('auth:refreshSession') as ConvexAuthApi['refreshSession'],
  signOut: makeFunctionReference<'mutation'>('auth:signOut') as ConvexAuthApi['signOut'],
  isAuthenticated: makeFunctionReference<'query'>('auth:isAuthenticated') as ConvexAuthApi['isAuthenticated'],
};

/** Every backend function the app calls, with its types. */
export const fn = {
  signIn: makeFunctionReference<'mutation'>('auth:signInWithUsernamePassword'),
  me: q<None, { student: StudentRecord }>('auth:studentMe'),
  getRegistration: q<None, RegistrationRecord>('student:getMyRegistration'),
  confirmNeeds: m<None, RegistrationRecord>('student:confirmNeeds'),
  listRequests: q<None, SupportRequest[]>('student:listMyRequests'),
  getRequest: q<{ id: string }, SupportRequest>('student:getMyRequest'),
  createRequest: m<{ request: NewRequest; voiceNoteIds?: string[] }, SupportRequest>('student:createRequest'),
  sendMessage: m<{ id: string; body: string; voiceNoteIds?: string[] }, SupportRequest>('student:sendMessage'),
  withdrawRequest: m<{ id: string }, SupportRequest>('student:withdrawRequest'),
  // Voice notes: answers spoken instead of typed (the recording goes to GIV; Gemini turns it into text).
  voiceUploadUrl: m<None, string>('voice:generateUploadUrl'),
  transcribe: a<{ storageId: string; durationMs: number }, { voiceNote?: VoiceNote; transcript?: string; error?: string }>('voice:transcribe'),
  voiceUrl: q<{ id: string }, string | null>('voice:url'),
  removeVoiceNote: m<{ id: string }, null>('voice:remove'),
  // The assistant (Gemini chatbot); the conversation is shared with the web portal.
  chatHistory: q<None, ChatMessage[]>('assistant:history'),
  askAssistant: a<{ text: string }, ChatMessage>('assistant:send'),
  clearChat: m<None, null>('assistant:clear'),
  saveExpoPush: m<{ token: string }, null>('notifications:saveExpoPush'),
  removePush: m<{ endpoint: string }, null>('notifications:remove'),
  // Accessibility settings, shared with the web portal (same names and values).
  getPreferences: q<None, { preferences: Record<string, string> | null }>('student:getPreferences'),
  savePreferences: m<{ preferences: Record<string, string> }, { preferences: Record<string, string> }>('student:savePreferences'),
} satisfies Record<string, FunctionReference<'query' | 'mutation' | 'action'>>;

/** Turns a backend error into an ApiError with a message that is safe to show. */
export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof ConvexError) {
    const data = e.data as { message?: string; status?: number };
    return new ApiError(data.message ?? 'Something went wrong. Please try again.', data.status ?? 400);
  }
  if (e instanceof TypeError) return new ApiError("We couldn't reach the server. Check your internet connection and try again.", 0);
  return new ApiError('Something went wrong on our side. Please try again.', 500);
}

/** The websocket waits for a connection; give up after a while so the screen can say so. */
async function call<T>(run: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TypeError('timeout')), 20_000);
  });
  try {
    return await Promise.race([run(), timeout]);
  } catch (e) {
    throw toApiError(e);
  } finally {
    clearTimeout(timer);
  }
}

const none = {} as None;

/** Phones record .m4a (AAC in MP4); the web records WebM. */
function audioTypeFor(uri: string) {
  const ext = /\.(\w+)(?:\?|$)/.exec(uri)?.[1]?.toLowerCase();
  return ext === 'webm' ? 'audio/webm' : ext === 'aac' ? 'audio/aac' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
}

export const api = {
  confirmNeeds: () => call(() => convex.mutation(fn.confirmNeeds, none)),
  createRequest: (request: NewRequest, voiceNoteIds?: string[]) =>
    call(() => convex.mutation(fn.createRequest, { request, ...(voiceNoteIds?.length ? { voiceNoteIds } : {}) })),
  sendMessage: (id: string, body: string, voiceNoteIds?: string[]) =>
    call(() => convex.mutation(fn.sendMessage, { id, body, ...(voiceNoteIds?.length ? { voiceNoteIds } : {}) })),

  /**
   * A spoken answer: upload the recording (a file on the phone, or a blob: URL on the web), then the backend keeps it
   * for GIV and Gemini turns it into text. Returns the voice note to send with the answer, the text, and/or a message.
   */
  transcribe: async (fileUri: string, durationMs: number) => {
    const uploadUrl = await call(() => convex.mutation(fn.voiceUploadUrl, none));
    try {
      const audio = await (await fetch(fileUri)).blob();
      // On the web the recording is a blob: URL with its own type; on phones, go by the file's extension.
      const type = /^(blob|data):/.test(fileUri) ? audio.type || 'audio/webm' : audioTypeFor(fileUri);
      const res = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': type }, body: audio });
      if (!res.ok) throw new ApiError('We could not upload your recording. Please try again.', res.status);
      const { storageId } = (await res.json()) as { storageId: string };
      // Gemini can take a while on long recordings, so this isn't cut off at the usual 20 seconds.
      return await convex.action(fn.transcribe, { storageId, durationMs: Math.round(durationMs) });
    } catch (e) {
      if (__DEV__) console.warn('Voice note upload failed', String(e), fileUri.slice(0, 60));
      throw toApiError(e);
    }
  },
  voiceUrl: (id: string) => call(() => convex.query(fn.voiceUrl, { id })),
  removeVoiceNote: (id: string) => call(() => convex.mutation(fn.removeVoiceNote, { id })),

  askAssistant: async (text: string) => {
    try {
      return await convex.action(fn.askAssistant, { text });
    } catch (e) {
      throw toApiError(e);
    }
  },
  clearChat: () => call(() => convex.mutation(fn.clearChat, none)),

  withdrawRequest: (id: string) => call(() => convex.mutation(fn.withdrawRequest, { id })),
  saveExpoPush: (token: string) => call(() => convex.mutation(fn.saveExpoPush, { token })),
  removePush: (endpoint: string) => call(() => convex.mutation(fn.removePush, { endpoint })),
  getPreferences: () => call(() => convex.query(fn.getPreferences, none)),
  savePreferences: (preferences: Record<string, string>) => call(() => convex.mutation(fn.savePreferences, { preferences })),
};
