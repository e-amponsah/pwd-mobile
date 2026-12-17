import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReadAloud } from '@/a11y/ReadAloud';
import { api, ApiError, fn } from '@/api/client';
import { useLive } from '@/api/live';
import { CalendarBlankIcon, categoryIcon, LightningIcon, MicrophoneIcon, PaperPlaneRightIcon, PlusIcon, type Icon } from '@/components/icons';
import { RequestStatusBadge } from '@/components/RequestStatusBadge';
import { AppText, Button, IconButton, Loading, Notice, TextLink } from '@/components/ui';
import { formatDuration, LivePreview, PlayRecording, RecordingBar, useVoiceNotes, VoiceNoteList } from '@/components/VoiceNotes';
import { VOICE_NOTE_MAX_PER_MESSAGE, type VoiceNote } from '@/api/schema';
import { labelOf, requestCategoryLabels, urgencyLabels } from '@/content/options';
import { formatDate, formatDateTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { markSeen } from '@/lib/registration';
import { font, radius, space, useTextStyle, useTheme } from '@/theme';

export default function RequestDetail() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { id, justCreated } = useLocalSearchParams<{ id: string; justCreated?: string }>();
  // Live: a GIV reply or status change appears here without refreshing.
  const live = useLive(fn.getRequest, { id });
  const req = live.data;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Opening the request counts as reading GIV's replies; announce replies that arrive while it's open.
  const seenGiv = useRef<number | null>(null);
  useEffect(() => {
    if (!req) return;
    void markSeen(req);
    const givCount = req.messages.filter((m) => m.from === 'giv').length;
    if (seenGiv.current !== null && givCount > seenGiv.current) {
      const last = [...req.messages].reverse().find((m) => m.from === 'giv');
      AccessibilityInfo.announceForAccessibility(`New reply from ${last?.author ?? 'the GIV Office'}.`);
    }
    seenGiv.current = givCount;
  }, [req]);

  if (live.error && !req) {
    return (
      <View style={{ flex: 1, padding: space.lg, backgroundColor: t.canvas }}>
        <Notice tone="error" title="Request not found">
          {live.error.message}
        </Notice>
      </View>
    );
  }
  if (!req) return <Loading label="Loading your request" />;
  const closed = req.status === 'resolved' || req.status === 'withdrawn';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
    >
      <Stack.Screen options={{ title: req.id, headerRight: closed ? undefined : () => <WithdrawLink id={req.id} /> }} />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {justCreated ? <Notice tone="success">Sent. GIV will reply here.</Notice> : null}

        <View style={{ gap: space.sm }}>
          <RequestStatusBadge status={req.status} />
          <AppText variant="title">{req.title}</AppText>
          <View style={styles.chips}>
            <Chip icon={categoryIcon[req.category]} label={labelOf(requestCategoryLabels, req.category)} />
            <Chip icon={LightningIcon} label={labelOf(urgencyLabels, req.urgency)} a11y="How soon" />
            {req.neededBy ? <Chip icon={CalendarBlankIcon} label={`By ${formatDate(req.neededBy)}`} /> : null}
          </View>
        </View>

        <ReadAloud
          label="Listen to the conversation"
          text={[
            req.title,
            `You wrote: ${req.details}`,
            ...req.messages.map((m) => `${m.from === 'giv' ? (m.author ?? 'The GIV Office') : 'You'} wrote: ${m.body}`),
          ].join('. ')}
        />

        <View style={[styles.rule, { borderColor: t.line }]}>
          <AppText variant="caption" muted style={[styles.ruleText, { backgroundColor: t.canvas }]}>
            Conversation
          </AppText>
        </View>

        <View style={{ gap: space.md }}>
          <Message from="student" author="You" at={req.createdAt} body={req.details} voiceNotes={req.voiceNotes} />
          {req.messages.map((m) => (
            <Message key={m.id} from={m.from} author={m.from === 'giv' ? (m.author ?? 'GIV Office') : 'You'} at={m.at} body={m.body} voiceNotes={m.voiceNotes} />
          ))}
          {req.messages.every((m) => m.from !== 'giv') && !closed ? (
            <AppText variant="small" muted style={{ textAlign: 'center' }}>
              An officer will reply here, usually within a few working days.
            </AppText>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: t.surface, borderTopColor: t.line, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        {closed ? (
          <View style={{ gap: space.sm }}>
            <AppText variant="small" muted style={{ textAlign: 'center' }}>
              {req.status === 'withdrawn' ? 'You withdrew this request.' : 'GIV marked this request as done.'}
            </AppText>
            <Button variant="secondary" icon={PlusIcon} label="Start a new request" onPress={() => router.replace('/requests/new')} />
          </View>
        ) : (
          <Composer id={req.id} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Chip({ icon: I, label, a11y }: { icon: Icon; label: string; a11y?: string }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={a11y ? `${a11y}: ${label}` : label} style={[styles.chip, { backgroundColor: t.surface, borderColor: t.line }]}>
      <I size={16} color={t.primary} weight="duotone" />
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

function Message({
  from,
  author,
  at,
  body,
  voiceNotes,
}: {
  from: 'student' | 'giv';
  author: string;
  at: string;
  body: string;
  voiceNotes?: VoiceNote[];
}) {
  const t = useTheme();
  const mine = from === 'student';
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', gap: 4 }}>
      <View accessible accessibilityLabel={`${mine ? 'You' : author}, ${formatDateTime(at)}. ${body}`} style={{ gap: 4 }}>
        {!mine ? (
          <AppText variant="caption" color={t.primary} style={{ fontFamily: font.semibold, marginLeft: space.sm }}>
            {author}
          </AppText>
        ) : null}
        <View
          style={[
            styles.bubble,
            mine
              ? { backgroundColor: t.primary, borderBottomRightRadius: 6 }
              : { backgroundColor: t.surface, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: t.line },
          ]}
        >
          <AppText color={mine ? t.onPrimary : t.ink}>{body}</AppText>
        </View>
      </View>
      {voiceNotes?.map((n, i) => (
        <View key={n.id} style={[styles.recording, { alignSelf: mine ? 'flex-end' : 'flex-start', backgroundColor: t.surface, borderColor: t.line }]}>
          <MicrophoneIcon size={16} color={t.primary} weight="duotone" />
          <AppText variant="small" muted style={{ fontVariant: ['tabular-nums'] }}>
            Your recording · {formatDuration(n.durationMs)}
          </AppText>
          <PlayRecording id={n.id} label={`your recording ${i + 1}, ${formatDuration(n.durationMs)}`} />
        </View>
      ))}
      <AppText variant="caption" muted style={{ alignSelf: mine ? 'flex-end' : 'flex-start', marginHorizontal: space.sm }}>
        {formatDateTime(at)}
      </AppText>
    </View>
  );
}

/** The reply box, pinned to the bottom like a messaging app. */
function Composer({ id }: { id: string }) {
  const t = useTheme();
  const text = useTextStyle();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);
  const voice = useVoiceNotes({
    notes: voiceNotes,
    onNotesChange: setVoiceNotes,
    onText: (words) => setBody((cur) => (cur.trim() ? `${cur.trimEnd()}${/[.!?]$/.test(cur.trim()) ? '' : '.'} ${words}` : words)),
    fieldLabel: 'your reply',
    max: VOICE_NOTE_MAX_PER_MESSAGE,
  });
  const send = async () => {
    if (!body.trim()) return setError('Write a message before sending.');
    setBusy(true);
    setError('');
    try {
      await api.sendMessage(id, body, voiceNotes.map((n) => n.id));
      setBody('');
      setVoiceNotes([]);
      haptic.success();
      AccessibilityInfo.announceForAccessibility('Message sent.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Your message was not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space.xs }}>
      {error ? (
        <AppText variant="small" color={t.danger} accessibilityLiveRegion="polite" style={{ fontFamily: font.medium }}>
          {error}
        </AppText>
      ) : null}
      <VoiceNoteList v={voice} notes={voiceNotes} fieldLabel="your reply" />
      <LivePreview v={voice} />
      {voice.phase === 'recording' ? (
        <RecordingBar v={voice} fieldLabel="your reply" />
      ) : (
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Reply to GIV"
            placeholder="Reply to GIV"
            placeholderTextColor={t.muted}
            value={body}
            onChangeText={(v) => {
              setBody(v);
              if (error) setError('');
            }}
            multiline
            maxLength={3000}
            style={[text(styles.input), { backgroundColor: t.canvas, borderColor: error ? t.danger : t.line, color: t.ink }, t.high && { borderWidth: 1.5 }]}
          />
          <IconButton
            icon={MicrophoneIcon}
            tone="plain"
            label={voice.phase === 'transcribing' ? 'Turning your recording into text' : 'Record your reply'}
            accessibilityHint="Speak instead of typing. GIV also gets the recording."
            onPress={voice.start}
            busy={voice.phase !== 'idle'}
            disabled={voice.full}
          />
          <IconButton icon={PaperPlaneRightIcon} label="Send message" onPress={() => void send()} busy={busy} disabled={!body.trim() || voice.phase !== 'idle'} />
        </View>
      )}
    </View>
  );
}

function WithdrawLink({ id }: { id: string }) {
  const withdraw = () =>
    void api
      .withdrawRequest(id)
      .then(() => haptic.warning())
      .catch(() => {});
  return (
    <View style={{ paddingHorizontal: space.xs }}>
      <TextLink
        label="Withdraw"
        accessibilityLabel="Withdraw this request"
        onPress={() => {
          const message = 'GIV will stop working on it. You can always send a new request later.';
          if (Platform.OS === 'web') {
            if (globalThis.confirm?.(`Withdraw this request? ${message}`)) withdraw();
            return;
          }
          Alert.alert('Withdraw this request?', message, [
            { text: 'Keep it', style: 'cancel' },
            { text: 'Withdraw', style: 'destructive', onPress: withdraw },
          ]);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.lg, gap: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: 6 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center', marginVertical: space.xs },
  ruleText: { marginTop: -10, paddingHorizontal: space.md },
  recording: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.pill, paddingLeft: space.md, paddingRight: space.xs },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg, paddingTop: space.md },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, width: '100%', maxWidth: 680, alignSelf: 'center' },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 140,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    fontFamily: font.regular,
  },
});
