import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule as SpeechModuleValue } from 'expo-speech-recognition';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { api, ApiError } from '@/api/client';
import { VOICE_NOTE_MAX_SECONDS, type VoiceNote } from '@/api/schema';
import { MicrophoneIcon, PauseIcon, PlayIcon, StopIcon, TrashIcon, XIcon } from '@/components/icons';
import { AppText, Button, Notice } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { font, radius, space, useTheme } from '@/theme';

/*
 * "Record your answer": the student speaks instead of typing. The recording is uploaded, the backend turns it into
 * text with Gemini (voice:transcribe) and the words are added to the box for the student to check. The recording
 * goes to GIV with the answer, so staff can listen if the words come out wrong; the student sees each one and can
 * play or delete it. Same behaviour as the web portal (pwd-frontend/src/a11y/voice.tsx).
 *
 * Live preview: where the phone can (Android 13+ and iOS, with expo-speech-recognition in the build), one native
 * session both shows the words as they are spoken and saves the recording (WAV, 16 kHz mono, about 2 MB a minute).
 * That same recording then goes to Gemini and GIV, as before. The preview is only a preview: Gemini's more careful
 * text is what goes into the box, unless Gemini fails, when the preview is used rather than nothing. Elsewhere
 * (older Android, web, or a build made before the module was added) it records with expo-audio, without a preview.
 */

type SpeechModule = typeof SpeechModuleValue;
/** Missing in builds made before expo-speech-recognition was added: then there's no preview, and nothing breaks. */
const Speech = Platform.OS === 'web' ? null : requireOptionalNativeModule<SpeechModule>('ExpoSpeechRecognition');
const canGoLive = () => {
  try {
    return !!Speech && Speech.supportsRecording() && Speech.isRecognitionAvailable();
  } catch {
    return false;
  }
};
/** Ghanaian English first; not every phone has it. */
const LANGS = ['en-GH', 'en-GB'];
/** Speech recognition is one per app: the answer that started it is the one that gets its events. */
let activeOwner: object | null = null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Session = {
  keep: boolean;
  uri: string | null;
  startedAt: number;
  endedAt: number;
  lang: number;
  retry: boolean;
  final: string;
  interim: string;
  error: string;
};

/** Speech needs far less than music: mono, 64 kbps. Phones record .m4a (AAC); the web records WebM. */
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64_000,
  web: { mimeType: 'audio/webm', bitsPerSecond: 64_000 },
};
const MIN_MS = 800;

export const formatDuration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const say = (message: string) => AccessibilityInfo.announceForAccessibility(message);

type Phase = 'idle' | 'starting' | 'recording' | 'transcribing';

/**
 * Recording and transcribing for one answer. `notes` are the answer's recordings so far; new ones are passed to
 * `onNotesChange`, and the text to `onText`.
 */
export function useVoiceNotes({
  notes,
  onNotesChange,
  onText,
  fieldLabel,
  max = 5,
}: {
  notes: VoiceNote[];
  onNotesChange: (notes: VoiceNote[]) => void;
  onText: (text: string) => void;
  fieldLabel: string;
  max?: number;
}) {
  const recorder = useAudioRecorder(OPTIONS);
  const state = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsSettings, setNeedsSettings] = useState(false);
  const startedAt = useRef(0);
  const latest = useRef({ notes, onNotesChange, onText });
  latest.current = { notes, onNotesChange, onText };

  // Live preview (speech recognition) state. `live` is null when recording without a preview.
  const owner = useRef({}).current;
  const session = useRef<Session | null>(null);
  const [live, setLive] = useState<{ final: string; interim: string } | null>(null);
  const [liveElapsed, setLiveElapsed] = useState(0);
  const ticker = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  /** Uploads a finished recording, puts Gemini's words (or, failing that, the preview's) in the box. */
  const process = useCallback(
    async (uri: string, durationMs: number, previewText: string) => {
      setPhase('transcribing');
      say('Turning your recording into text.');
      try {
        const result = await api.transcribe(uri, durationMs);
        const { notes: current, onNotesChange: setNotes, onText: addText } = latest.current;
        if (result.transcript) {
          addText(result.transcript);
          haptic.success();
          say(`Your words were added to ${fieldLabel}. Check them, and change anything that is wrong.`);
        }
        if (result.voiceNote) setNotes([...current, result.voiceNote]);
        if (result.error) {
          if (result.voiceNote && previewText) {
            // Gemini couldn't do it, but the live preview heard something: use that rather than nothing.
            addText(previewText);
            const msg = 'We used the quick live text, which can be less accurate. Check it carefully. GIV also gets the recording.';
            setNotice(msg);
            say(msg);
          } else {
            if (result.voiceNote) setNotice(result.error);
            else setError(result.error);
            say(result.error);
          }
        }
      } catch (e) {
        if (__DEV__) console.warn('Voice note failed', e, (e as { cause?: unknown }).cause);
        setError(e instanceof ApiError ? e.message : 'We could not send your recording. Please try again, or type your answer.');
      } finally {
        setLive(null);
        setPhase('idle');
      }
    },
    [fieldLabel],
  );

  const beginLive = useCallback((s: Session) => {
    activeOwner = owner;
    Speech!.start({
      lang: LANGS[s.lang],
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
      addsPunctuation: Platform.OS === 'ios',
      iosTaskHint: 'dictation',
      // Students pause to think: don't end the session on a short silence.
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 60_000 },
      recordingOptions: { persist: true, outputSampleRate: 16_000, outputEncoding: 'pcmFormatInt16' },
    });
  }, [owner]);

  /** The speech session has ended (Stop, Cancel, the time limit, or the phone ended it): use the recording. */
  const finishLive = useCallback(
    async (s: Session) => {
      if (s.retry) {
        s.retry = false;
        return beginLive(s);
      }
      clearInterval(ticker.current);
      session.current = null;
      if (activeOwner === owner) activeOwner = null;
      if (!s.keep) {
        setLive(null);
        setPhase('idle');
        return say('Recording cancelled.');
      }
      for (let i = 0; i < 10 && !s.uri; i++) await sleep(100); // the file is announced just before the end
      const durationMs = Math.max(0, (s.endedAt || Date.now()) - s.startedAt);
      if (!s.uri) {
        setLive(null);
        setPhase('idle');
        return setError(s.error || "We couldn't save that recording. Please try again, or type your answer.");
      }
      if (durationMs < MIN_MS) {
        setLive(null);
        setPhase('idle');
        return setError('That recording was too short. Wait a moment after you press record, then speak.');
      }
      await process(s.uri, durationMs, `${s.final} ${s.interim}`.trim());
    },
    [beginLive, owner, process],
  );
  const finishLiveRef = useRef(finishLive);
  finishLiveRef.current = finishLive;

  useEffect(() => {
    if (!Speech) return;
    const mine = () => (activeOwner === owner ? session.current : null);
    const subs = [
      Speech.addListener('audiostart', (e) => {
        const s = mine();
        if (s) s.startedAt = e.timestamp || Date.now();
      }),
      Speech.addListener('result', (e) => {
        const s = mine();
        if (!s) return;
        const words = (e.results[0]?.transcript ?? '').trim();
        if (e.isFinal) {
          s.final = `${s.final} ${words}`.trim();
          s.interim = '';
        } else s.interim = words;
        setLive({ final: s.final, interim: s.interim });
      }),
      Speech.addListener('audioend', (e) => {
        const s = mine();
        if (!s) return;
        s.uri = e.uri;
        s.endedAt = e.timestamp || Date.now();
      }),
      Speech.addListener('error', (e) => {
        const s = mine();
        if (!s) return;
        if (e.error === 'language-not-supported' && s.lang < LANGS.length - 1) {
          s.lang += 1;
          s.retry = true;
        } else if (e.error === 'not-allowed') {
          s.error = 'Allow Ability Connect to use the microphone and speech recognition to record your answer.';
        } else if (e.error !== 'no-speech' && e.error !== 'aborted' && e.error !== 'speech-timeout') {
          if (__DEV__) console.warn('Speech recognition error', e.error, e.message);
          s.error = "We couldn't record just now. Please try again, or type your answer.";
        }
      }),
      Speech.addListener('end', () => {
        const s = mine();
        if (s) void finishLiveRef.current(s);
      }),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [owner]);

  // Leaving the screen mid-recording: stop listening and drop the recording.
  useEffect(
    () => () => {
      clearInterval(ticker.current);
      if (session.current && activeOwner === owner) {
        session.current.keep = false;
        Speech?.abort();
      }
    },
    [owner],
  );

  const start = useCallback(async () => {
    setError('');
    setNotice('');
    setNeedsSettings(false);
    setPhase('starting');
    if (canGoLive() && !activeOwner) {
      try {
        const permission = await Speech!.requestPermissionsAsync();
        if (permission.granted) {
          const now = Date.now();
          const s: Session = { keep: true, uri: null, startedAt: now, endedAt: 0, lang: 0, retry: false, final: '', interim: '', error: '' };
          session.current = s;
          setLive({ final: '', interim: '' });
          setLiveElapsed(0);
          beginLive(s);
          startedAt.current = now;
          ticker.current = setInterval(() => {
            const ms = Date.now() - now;
            setLiveElapsed(ms);
            if (ms >= VOICE_NOTE_MAX_SECONDS * 1000) Speech!.stop();
          }, 250);
          setPhase('recording');
          haptic.tap();
          say('Recording. Speak now, and press Stop when you have finished.');
          return;
        }
        // No permission for speech recognition (iOS asks for it on its own): record without the preview.
      } catch (e) {
        if (__DEV__) console.warn('Live preview unavailable', e);
        session.current = null;
        activeOwner = null;
        setLive(null);
      }
    }
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setPhase('idle');
        setNeedsSettings(!permission.canAskAgain && Platform.OS !== 'web');
        setError('Allow Ability Connect to use the microphone to record your answer.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      setPhase('recording');
      haptic.tap();
      say('Recording. Speak now, and press Stop when you have finished.');
    } catch {
      setPhase('idle');
      setError("We couldn't start recording. Please try again, or type your answer.");
    }
  }, [recorder]);

  const finish = useCallback(
    async (keep: boolean) => {
      const durationMs = Math.max(state.durationMillis, Date.now() - startedAt.current);
      try {
        await recorder.stop();
      } catch {
        // Already stopped.
      }
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = recorder.uri;
      if (!keep) {
        setPhase('idle');
        return say('Recording cancelled.');
      }
      if (!uri || durationMs < MIN_MS) {
        setPhase('idle');
        return setError('That recording was too short. Wait a moment after you press record, then speak.');
      }
      await process(uri, durationMs, '');
    },
    [recorder, state.durationMillis, process],
  );

  // The "kept your recording" notice is about recordings not sent yet; clear it once they've gone (sent or deleted).
  useEffect(() => {
    if (notes.length === 0) setNotice('');
  }, [notes.length]);

  // Stop at the longest length the backend accepts (the live preview's timer does this itself).
  useEffect(() => {
    if (phase === 'recording' && !session.current && state.durationMillis >= VOICE_NOTE_MAX_SECONDS * 1000) void finish(true);
  }, [phase, state.durationMillis, finish]);

  const remove = useCallback(async (id: string) => {
    try {
      await api.removeVoiceNote(id);
      const { notes: current, onNotesChange: setNotes } = latest.current;
      setNotes(current.filter((n) => n.id !== id));
      say('Recording deleted. Your typed answer is still there.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We couldn't delete that recording. Please try again.");
    }
  }, []);

  return {
    phase,
    elapsed: phase === 'recording' ? (live ? liveElapsed : state.durationMillis) : 0,
    /** The words so far, while recording with a live preview; null without one. */
    live,
    full: notes.length >= max,
    error,
    notice,
    needsSettings,
    start: () => void start(),
    stop: () => (session.current ? Speech?.stop() : void finish(true)),
    cancel: () => {
      if (session.current) {
        session.current.keep = false;
        Speech?.abort();
      } else void finish(false);
    },
    remove: (id: string) => void remove(id),
  };
}

export type VoiceNotesState = ReturnType<typeof useVoiceNotes>;

/** Shown while recording: a timer, Stop and Cancel. */
export function RecordingBar({ v, fieldLabel }: { v: VoiceNotesState; fieldLabel: string }) {
  const t = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: t.dangerTint }]}>
      <View
        accessible
        accessibilityLabel={`Recording ${fieldLabel}, ${formatDuration(v.elapsed)} of ${VOICE_NOTE_MAX_SECONDS / 60} minutes`}
        style={styles.timer}
      >
        <View style={[styles.dot, { backgroundColor: t.danger }]} />
        <AppText style={{ fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}>
          {formatDuration(v.elapsed)} / {formatDuration(VOICE_NOTE_MAX_SECONDS * 1000)}
        </AppText>
      </View>
      <View style={styles.barActions}>
        <Button variant="ghost" compact icon={XIcon} label="Cancel" onPress={v.cancel} />
        <Button variant="danger" compact icon={StopIcon} label="Stop" onPress={v.stop} accessibilityHint="Stops recording and turns it into text" />
      </View>
    </View>
  );
}

/**
 * The words so far, while recording (and while Gemini checks them). Not announced as they arrive: that would talk
 * over the student. Screen reader users hear the final words when they go into the box.
 */
export function LivePreview({ v }: { v: VoiceNotesState }) {
  const t = useTheme();
  if (!v.live || (v.phase !== 'recording' && v.phase !== 'transcribing')) return null;
  const checking = v.phase === 'transcribing';
  const { final, interim } = v.live;
  return (
    <View style={[styles.preview, { borderColor: t.line, backgroundColor: t.surface }]}>
      <AppText variant="small" muted style={{ fontFamily: font.semibold }}>
        {checking ? 'Checking your words…' : 'Live preview'}
      </AppText>
      {final || interim ? (
        <AppText style={checking ? { opacity: 0.7 } : undefined}>
          {final}
          {interim ? <AppText color={t.muted}>{`${final ? ' ' : ''}${interim}`}</AppText> : null}
        </AppText>
      ) : !checking ? (
        <AppText muted>Start speaking. Your words will appear here.</AppText>
      ) : null}
      <AppText variant="small" muted>
        {checking ? 'A more careful version is on its way, and will go into the box.' : 'When you stop, a more careful version of your words goes into the box.'}
      </AppText>
    </View>
  );
}

/** Notices, errors and the recordings sent with this answer (each can be played or deleted). */
export function VoiceNoteList({ v, notes, fieldLabel }: { v: VoiceNotesState; notes: VoiceNote[]; fieldLabel: string }) {
  const t = useTheme();
  return (
    <>
      {notes.length > 0 ? (
        <View style={[styles.list, { borderColor: t.line, backgroundColor: t.surface }]}>
          <AppText variant="small" style={{ fontFamily: font.semibold }}>
            Recordings sent to GIV with this answer
          </AppText>
          {notes.map((n, i) => {
            const label = `Recording ${i + 1} for ${fieldLabel}, ${formatDuration(n.durationMs)}`;
            return (
              <View key={n.id} style={styles.item}>
                <AppText variant="small" muted style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
                  Recording {i + 1} · {formatDuration(n.durationMs)}
                </AppText>
                <PlayRecording id={n.id} label={label} />
                <SmallAction icon={TrashIcon} label="Delete" a11y={`Delete ${label}`} danger onPress={() => v.remove(n.id)} />
              </View>
            );
          })}
        </View>
      ) : null}
      {v.notice ? <Notice>{v.notice}</Notice> : null}
      {v.error ? (
        <Notice tone="error">
          <AppText variant="small">{v.error}</AppText>
          {v.needsSettings ? (
            <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={{ minHeight: 32, justifyContent: 'center' }}>
              <AppText variant="small" color={t.primary} style={{ fontFamily: font.semibold }}>
                Open settings
              </AppText>
            </Pressable>
          ) : null}
        </Notice>
      ) : null}
    </>
  );
}

/** The whole control under a long text field: record button, recording bar, recordings. */
export function VoiceInput({ v, notes, fieldLabel }: { v: VoiceNotesState; notes: VoiceNote[]; fieldLabel: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {v.phase === 'recording' ? (
        <RecordingBar v={v} fieldLabel={fieldLabel} />
      ) : (
        <Button
          variant="secondary"
          compact
          icon={MicrophoneIcon}
          label={v.phase === 'transcribing' ? 'Turning it into text…' : v.phase === 'starting' ? 'Starting…' : 'Record your answer'}
          busy={v.phase === 'transcribing' || v.phase === 'starting'}
          disabled={v.full}
          accessibilityHint={`Speak instead of typing ${fieldLabel}. GIV also gets the recording.`}
          onPress={v.start}
        />
      )}
      <LivePreview v={v} />
      {v.phase === 'idle' && notes.length === 0 ? (
        <AppText variant="small" muted>
          Speak instead of typing. GIV also gets the recording, in case any words come out wrong.
        </AppText>
      ) : null}
      {v.full && v.phase === 'idle' ? (
        <AppText variant="small" muted>
          You can't add more recordings here. You can still type.
        </AppText>
      ) : null}
      <VoiceNoteList v={v} notes={notes} fieldLabel={fieldLabel} />
    </View>
  );
}

function SmallAction({
  icon: I,
  label,
  a11y,
  onPress,
  danger,
  busy,
}: {
  icon: typeof PlayIcon;
  label: string;
  a11y: string;
  onPress: () => void;
  danger?: boolean;
  busy?: boolean;
}) {
  const t = useTheme();
  const color = danger ? t.danger : t.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ busy: !!busy }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      hitSlop={4}
      style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}
    >
      <I size={18} color={color} weight={danger ? 'bold' : 'fill'} />
      <AppText variant="small" color={color} style={{ fontFamily: font.semibold }}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Plays one of the student's own recordings. The link is fetched the first time they press Play. */
export function PlayRecording({ id, label }: { id: string; label: string }) {
  const t = useTheme();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (url) return <Player url={url} label={label} />;
  return (
    <>
      <SmallAction
        icon={PlayIcon}
        label="Play"
        a11y={`Play ${label}`}
        busy={loading}
        onPress={() => {
          setLoading(true);
          setError('');
          api
            .voiceUrl(id)
            .then((u) => (u ? setUrl(u) : setError("We can't find that recording.")))
            .catch((e) => setError(e instanceof ApiError ? e.message : "We couldn't play that recording."))
            .finally(() => setLoading(false));
        }}
      />
      {error ? (
        <AppText variant="small" color={t.danger} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </>
  );
}

function Player({ url, label }: { url: string; label: string }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).finally(() => player.play());
  }, [player]);
  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      void player.seekTo(0);
    }
  }, [status.didJustFinish, player]);
  return status.playing ? (
    <SmallAction icon={PauseIcon} label="Pause" a11y={`Pause ${label}`} onPress={() => player.pause()} />
  ) : (
    <SmallAction icon={PlayIcon} label="Play" a11y={`Play ${label}`} onPress={() => player.play()} />
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm, borderRadius: radius.md, padding: space.sm, paddingLeft: space.md },
  timer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  barActions: { flexDirection: 'row', gap: space.xs },
  preview: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: space.md, gap: space.xs },
  list: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  small: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 4 },
});
