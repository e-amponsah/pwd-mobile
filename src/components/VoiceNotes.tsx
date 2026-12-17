import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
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
 */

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

  const start = useCallback(async () => {
    setError('');
    setNotice('');
    setNeedsSettings(false);
    setPhase('starting');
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
          if (result.voiceNote) setNotice(result.error);
          else setError(result.error);
          say(result.error);
        }
      } catch (e) {
        if (__DEV__) console.warn('Voice note failed', e, (e as { cause?: unknown }).cause);
        setError(e instanceof ApiError ? e.message : 'We could not send your recording. Please try again, or type your answer.');
      } finally {
        setPhase('idle');
      }
    },
    [recorder, state.durationMillis, fieldLabel],
  );

  // The "kept your recording" notice is about recordings not sent yet; clear it once they've gone (sent or deleted).
  useEffect(() => {
    if (notes.length === 0) setNotice('');
  }, [notes.length]);

  // Stop at the longest length the backend accepts.
  useEffect(() => {
    if (phase === 'recording' && state.durationMillis >= VOICE_NOTE_MAX_SECONDS * 1000) void finish(true);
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
    elapsed: phase === 'recording' ? state.durationMillis : 0,
    full: notes.length >= max,
    error,
    notice,
    needsSettings,
    start: () => void start(),
    stop: () => void finish(true),
    cancel: () => void finish(false),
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
  list: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  small: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 4 },
});
