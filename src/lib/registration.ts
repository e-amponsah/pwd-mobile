import type { RegistrationRecord, SupportRequest } from '@/api/schema';
import { tokenStorage } from '@/api/client';
import { currentSemesterStart } from './dates';

/* Rules shared with the web portal (pwd-frontend), so students see the same thing on the phone and on the web. */

/** Needs change between semesters. Once a semester, ask the student to confirm or update. */
export function needsCheckIn(record: RegistrationRecord) {
  if (record.status === 'draft') return false;
  const last = record.confirmedAt ?? record.submittedAt;
  return !last || new Date(last) < currentSemesterStart();
}

/** What the student can expect next, for each stage after sending. */
export const NEXT_STEPS: Partial<Record<RegistrationRecord['status'], string>> = {
  submitted: 'An officer will read your details, usually within five working days. You do not need to do anything now.',
  in_review: 'An officer is reading your details. They will contact you the way you asked, to talk about your support.',
  contacted: 'GIV is agreeing your support plan with you. Reply to their message or call the office if you have questions.',
  support_active:
    'Your support is in place. If something is not working, or your needs change, send a request or update your details.',
};

/** The note the backend adds when the student updates their own details (pwd-giv-backend convex/student.ts). */
const OWN_UPDATE_NOTE = 'You updated your details.';

/** GIV's latest note to the student, if any (not the student's own "you updated your details" entries). */
export const latestNote = (record: RegistrationRecord) =>
  [...record.history].reverse().find((h) => h.note && h.note !== OWN_UPDATE_NOTE);

// ───────── "New reply" badges ─────────
// Which GIV replies the student has already seen. Only request ids and reply counts are kept, never message content.

const SEEN_KEY = 'ac.seen-replies';
let seen: Record<string, number> = {};
let loaded = false;

export async function loadSeen() {
  if (loaded) return;
  try {
    seen = JSON.parse((await tokenStorage.getItem(SEEN_KEY)) ?? '{}') as Record<string, number>;
  } catch {
    seen = {};
  }
  loaded = true;
}

const givReplies = (r: SupportRequest) => r.messages.filter((m) => m.from === 'giv').length;
export const hasNewReply = (r: SupportRequest) => givReplies(r) > (seen[r.id] ?? 0);

export async function markSeen(r: SupportRequest) {
  seen = { ...seen, [r.id]: givReplies(r) };
  try {
    await tokenStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    // The badge just shows again next time.
  }
}
