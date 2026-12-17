/*
 * COPY of pwd-giv-backend/src/contract/schema.ts (the master; pwd-frontend has the same copy). Don't edit here first:
 * change the backend copy, then copy it here.
 */
import { z } from 'zod';

/*
 * ─────────────────────────────────────────────────────────────────────────────
 *  ABILITY CONNECT DATA CONTRACT
 *  What a student submits, and what the student portal and the GIV admin
 *  frontend both read. Master copy: pwd-giv-backend/src/contract/schema.ts.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ---------- Option lists (stored as these stable codes, shown with labels) ----------

export const CONTACT_METHODS = ['call', 'sms', 'whatsapp', 'email', 'in_person'] as const;
export const RESIDENCE_TYPES = ['hall', 'hostel', 'private', 'home'] as const;

/** Washington Group short set functional domains, plus psychosocial. */
export const FUNCTION_AREAS = [
  'seeing',
  'hearing',
  'walking',
  'remembering',
  'self_care',
  'communicating',
  'upper_body',
  'psychosocial',
] as const;

/**
 * Washington Group response scale (we drop "no difficulty": unselected means none). GIV asked for "cannot" to be taken
 * off the form; it stays here only so older registrations that used it still load and display.
 */
export const DIFFICULTY_LEVELS = ['some', 'a_lot', 'cannot'] as const;

export const CONDITIONS = [
  'blind_low_vision',
  'deaf_hard_of_hearing',
  'physical_mobility',
  'albinism',
  'learning_difficulty',
  'autism',
  'adhd',
  'mental_health',
  'epilepsy',
  'sickle_cell',
  'chronic_illness',
  'speech',
  'other',
] as const;

export const DOCUMENTATION = ['yes', 'no', 'in_progress'] as const;

/** Optional medical report or letter uploads (only when the student says they have one). */
export const DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_MAX_FILES = 3;

/**
 * Voice notes: when a student speaks an answer instead of typing it, the recording is kept and Gemini turns it into
 * text for the field. GIV staff can play the recording in case the text is wrong. Types are what browsers
 * (MediaRecorder: WebM/Opus, or MP4/AAC on Safari) and the Expo app (M4A/AAC) record.
 */
export const VOICE_NOTE_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
] as const;
export const VOICE_NOTE_MAX_BYTES = 10 * 1024 * 1024;
export const VOICE_NOTE_MAX_SECONDS = 300;
/** Recordings on one registration, one request or one reply. */
export const VOICE_NOTE_MAX_PER_REGISTRATION = 20;
export const VOICE_NOTE_MAX_PER_MESSAGE = 5;

export const ACADEMIC_SUPPORT = [
  'lecture_notes_early',
  'lecture_recordings',
  'note_taker',
  'sign_interpreter',
  'captioning',
  'accessible_venue',
  'front_seating',
  'braille_large_print',
  'assignment_extensions',
  'library_assistance',
] as const;

export const EXAM_SUPPORT = [
  'extra_time',
  'separate_room',
  'scribe',
  'reader',
  'large_print_paper',
  'braille_paper',
  'computer_use',
  'rest_breaks',
  'ground_floor_venue',
] as const;

export const LIVING_SUPPORT = [
  'ground_floor_room',
  'accessible_bathroom',
  'room_near_facilities',
  'room_for_assistant',
  'campus_transport',
  'accessible_route_guidance',
] as const;

export const DEVICES = [
  'wheelchair',
  'crutches_cane',
  'white_cane',
  'prosthesis',
  'hearing_aid',
  'screen_reader',
  'magnifier',
  'braille_device',
  'laptop',
  'smartphone',
  'sunscreen_hat', // common need for students with albinism
] as const;

/** Emotional and mental wellbeing: its own part of the support section, because GIV sees it as a major need. */
export const EMOTIONAL_SUPPORT = [
  'counselling',
  'check_ins',
  'stress_anxiety',
  'peer_support',
] as const;

/**
 * 'counselling' and 'peer_support' moved to EMOTIONAL_SUPPORT; they stay here only so older registrations still load
 * (the form moves them across when it opens).
 */
export const OTHER_SUPPORT = [
  'counselling',
  'health_services',
  'mentorship',
  'peer_support',
  'assistive_tech_training',
] as const;
export const MOVED_TO_EMOTIONAL = ['counselling', 'peer_support'] as const;

export const RELATIONSHIPS = ['parent', 'guardian', 'sibling', 'spouse', 'relative', 'friend', 'personal_assistant', 'other'] as const;

// ---------- Student record (from the university, read-only in this app) ----------

export const studentRecordSchema = z.object({
  studentId: z.string(),
  indexNumber: z.string(),
  fullName: z.string(),
  universityEmail: z.string(),
  college: z.string(),
  programme: z.string(),
  level: z.string(),
  campus: z.string(),
});
export type StudentRecord = z.infer<typeof studentRecordSchema>;

// ---------- Registration, step by step ----------

const ghPhone = z
  .string()
  .trim()
  .regex(/^(\+?233|0)\d{9}$/, 'Enter a Ghana phone number, for example 024 123 4567 or +233 24 123 4567');

const optionalText = z.string().trim().max(1000).optional().or(z.literal(''));

export const contactSchema = z
  .object({
    preferredName: optionalText,
    phone: ghPhone,
    whatsappSameAsPhone: z.boolean(),
    whatsapp: z.string().trim().optional(),
    personalEmail: z
      .string()
      .trim()
      .min(1, 'Enter your personal email address')
      .pipe(z.email('Enter a valid email address, for example ama@gmail.com')),
    contactMethods: z.array(z.enum(CONTACT_METHODS)).min(1, 'Choose at least one way for GIV to reach you'),
    residenceType: z.enum(RESIDENCE_TYPES, { error: 'Tell us where you stay' }),
    residenceName: optionalText,
  })
  .superRefine((v, ctx) => {
    if (!v.whatsappSameAsPhone && v.whatsapp && !/^(\+?233|0)\d{9}$/.test(v.whatsapp.replace(/\s/g, ''))) {
      ctx.addIssue({ code: 'custom', path: ['whatsapp'], message: 'Enter a valid Ghana WhatsApp number' });
    }
  });

/** A file the student uploaded. `id` is the Convex storage id; the server checks the student owns it. */
export const documentFileSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  size: z.number().int().nonnegative(),
  contentType: z.string().max(100),
});
export type DocumentFile = z.infer<typeof documentFileSchema>;

/**
 * A recording the student made instead of typing. `id` comes from `voice:transcribe`; the server checks the student
 * owns it and fills in the rest from its own records (never what the app claims).
 */
export const voiceNoteSchema = z.object({
  id: z.string().min(1).max(100),
  /** The registration answer it was spoken into, as a path, e.g. "support.examsOther". */
  field: z.string().max(60).optional(),
  durationMs: z.number().int().nonnegative(),
  /** What Gemini heard. The student may have edited the text in the field afterwards. */
  transcript: z.string().max(10_000).optional(),
});
export type VoiceNote = z.infer<typeof voiceNoteSchema>;

export const disabilitySchema = z
  .object({
    functions: z.partialRecord(z.enum(FUNCTION_AREAS), z.enum(DIFFICULTY_LEVELS)),
    conditions: z.array(z.enum(CONDITIONS)),
    otherCondition: optionalText,
    description: optionalText,
    documentation: z.enum(DOCUMENTATION, { error: 'Tell us whether you have a medical report or letter' }),
    /** Uploaded copies of the report or letter. Optional, even when the student has one. */
    documents: z.array(documentFileSchema).max(DOCUMENT_MAX_FILES, `You can upload up to ${DOCUMENT_MAX_FILES} files`).optional(),
  })
  .superRefine((v, ctx) => {
    if (Object.keys(v.functions).length === 0 && v.conditions.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['functions'],
        message: 'Choose at least one area of difficulty or one condition, so GIV knows how to help',
      });
    }
    if (v.conditions.includes('other') && !v.otherCondition?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['otherCondition'], message: 'Tell us about your other special needs, in your own words' });
    }
  });

/** Each section has a list to tick and an "Others" box to type anything not listed. `notes` is the student's own words. */
export const supportSchema = z.object({
  notes: optionalText,
  /** Optional so registrations sent before this part existed still load. */
  emotional: z.array(z.enum(EMOTIONAL_SUPPORT)).optional(),
  emotionalOther: optionalText,
  academic: z.array(z.enum(ACADEMIC_SUPPORT)),
  academicOther: optionalText,
  exams: z.array(z.enum(EXAM_SUPPORT)),
  examsOther: optionalText,
  living: z.array(z.enum(LIVING_SUPPORT)),
  livingOther: optionalText,
  devicesUsed: z.array(z.enum(DEVICES)),
  devicesOther: optionalText,
  other: z.array(z.enum(OTHER_SUPPORT)),
  otherSupportOther: optionalText,
});

export const emergencySchema = z.object({
  name: z.string().trim().min(2, 'Enter the name of your emergency contact'),
  relationship: z.enum(RELATIONSHIPS, { error: 'Choose how this person is related to you' }),
  phone: ghPhone,
  hasPersonalAssistant: z.boolean(),
  assistantName: optionalText,
});

/**
 * One confirmation: the details are accurate, and GIV may process them ethically and share them only as needed to
 * arrange the student's support. (GIV replaced the earlier separate sharing choices with this.) Must be true to
 * submit; typed as boolean so the form can start unticked.
 */
export const consentSchema = z.object({
  declaration: z.boolean().refine((v) => v, 'Please tick this box to confirm, so GIV can arrange your support'),
});

export const registrationSchema = z.object({
  contact: contactSchema,
  disability: disabilitySchema,
  support: supportSchema,
  emergency: emergencySchema,
  consent: consentSchema,
  /** Recordings behind spoken answers (optional). */
  voiceNotes: z
    .array(voiceNoteSchema)
    .max(VOICE_NOTE_MAX_PER_REGISTRATION, `You can attach up to ${VOICE_NOTE_MAX_PER_REGISTRATION} recordings`)
    .optional(),
});

export type ContactInfo = z.infer<typeof contactSchema>;
export type DisabilityInfo = z.infer<typeof disabilitySchema>;
export type SupportInfo = z.infer<typeof supportSchema>;
export type EmergencyInfo = z.infer<typeof emergencySchema>;
export type ConsentInfo = z.infer<typeof consentSchema>;
export type RegistrationData = z.infer<typeof registrationSchema>;

/** A draft may be partly filled. */
export type RegistrationDraft = {
  [K in Exclude<keyof RegistrationData, 'voiceNotes'>]?: Partial<RegistrationData[K]>;
} & { voiceNotes?: VoiceNote[] };

// ---------- Status lifecycle (GIV admin moves a record through these) ----------

export const STATUSES = ['draft', 'submitted', 'in_review', 'contacted', 'support_active'] as const;
export type RegistrationStatus = (typeof STATUSES)[number];

export type StatusEvent = {
  status: RegistrationStatus;
  at: string; // ISO date
  note?: string; // optional message from GIV shown to the student
};

/** What the server stores for one student. */
export type RegistrationRecord = {
  studentId: string;
  status: RegistrationStatus;
  draft: RegistrationDraft;
  data?: RegistrationData; // present once submitted
  history: StatusEvent[];
  updatedAt: string;
  submittedAt?: string;
  /** Last time the student confirmed their needs are still correct (asked once per semester). */
  confirmedAt?: string;
};

// ---------- Support requests (Phase 2) ----------
// A specific, time-bound ask, e.g. "exam arrangements for this semester's finals".

export const REQUEST_CATEGORIES = [
  'exam_arrangement',
  'lecture_access',
  'accommodation',
  'assistive_device',
  'mobility_transport',
  'counselling',
  'other',
] as const;

export const URGENCY = ['normal', 'soon', 'urgent'] as const;
export const REQUEST_STATUSES = ['open', 'in_progress', 'resolved', 'withdrawn'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const newRequestSchema = z.object({
  category: z.enum(REQUEST_CATEGORIES, { error: 'Choose what your request is about' }),
  title: z.string().trim().min(5, 'Give your request a short title, for example "Extra time for end of semester exams"').max(120),
  details: z.string().trim().min(15, 'Tell us a little more, so GIV knows what you need').max(3000),
  urgency: z.enum(URGENCY, { error: 'Choose how soon you need this' }),
  neededBy: z.string().optional().or(z.literal('')),
});
export type NewRequest = z.infer<typeof newRequestSchema>;

export type RequestMessage = {
  id: string;
  from: 'student' | 'giv';
  author?: string; // GIV officer's name
  body: string;
  at: string;
  /** Recordings the student spoke this reply with (only when there are some). */
  voiceNotes?: VoiceNote[];
};

export type SupportRequest = NewRequest & {
  id: string; // e.g. "REQ-0007"
  studentId: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  messages: RequestMessage[];
  /** Recordings the student spoke the details with (only when there are some). */
  voiceNotes?: VoiceNote[];
};

// ---------- Saved accessibility preferences (follow the student across devices) ----------
export type SavedPreferences = Record<string, string>;

// ---------- Assistant (the Gemini chatbot) ----------
// Answers general questions about the GIV Office and the portal. It can't see or change the student's records.

export const CHAT_MESSAGE_MAX = 1000;
export const chatInputSchema = z
  .string()
  .trim()
  .min(1, 'Type a question first.')
  .max(CHAT_MESSAGE_MAX, `Keep your question under ${CHAT_MESSAGE_MAX.toLocaleString('en-GB')} characters.`);

export type ChatMessage = {
  id: string;
  role: 'student' | 'assistant';
  text: string;
  at: string;
};
