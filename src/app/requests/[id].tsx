import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Platform, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api, ApiError, fn } from '@/api/client';
import { useLive } from '@/api/live';
import { AppText, Button, Card, Loading, Notice, Screen, TextField } from '@/components/ui';
import { RequestStatusBadge } from '@/components/RequestStatusBadge';
import { labelOf, requestCategoryLabels, urgencyLabels } from '@/content/options';
import { formatDate, formatDateTime } from '@/lib/dates';
import { markSeen } from '@/lib/registration';
import { radius, space, useTheme } from '@/theme';

export default function RequestDetail() {
  const { id, justCreated } = useLocalSearchParams<{ id: string; justCreated?: string }>();
  // Live: a GIV reply or status change appears here without refreshing.
  const live = useLive(fn.getRequest, { id });
  const req = live.data;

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
      <Screen edges={[]}>
        <Notice tone="error" title="Request not found">
          {live.error.message}
        </Notice>
      </Screen>
    );
  }
  if (!req) return <Loading label="Loading your request" />;
  const closed = req.status === 'resolved' || req.status === 'withdrawn';

  return (
    <Screen edges={[]}>
      {justCreated ? <Notice tone="success">Your request has been sent to the GIV Office.</Notice> : null}
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <RequestStatusBadge status={req.status} />
          <AppText variant="small" muted>
            {req.id}
          </AppText>
        </View>
        <AppText variant="title">{req.title}</AppText>
      </View>

      <Card>
        <Detail label="About" value={labelOf(requestCategoryLabels, req.category)} />
        <Detail label="How soon" value={labelOf(urgencyLabels, req.urgency)} />
        <Detail label="Needed by" value={req.neededBy ? formatDate(req.neededBy) : 'No date given'} />
      </Card>

      <View style={{ gap: space.md }}>
        <AppText variant="heading">Conversation</AppText>
        <Message from="student" author="You" at={req.createdAt} body={req.details} />
        {req.messages.map((m) => (
          <Message key={m.id} from={m.from} author={m.from === 'giv' ? (m.author ?? 'GIV Office') : 'You'} at={m.at} body={m.body} />
        ))}
        {req.status === 'withdrawn' ? (
          <AppText muted style={{ textAlign: 'center' }}>
            You withdrew this request.
          </AppText>
        ) : null}
      </View>

      {!closed ? <ReplyBox id={req.id} /> : null}
      {!closed ? <WithdrawButton id={req.id} /> : null}
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="small" muted>
        {label}
      </AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

function Message({ from, author, at, body }: { from: 'student' | 'giv'; author: string; at: string; body: string }) {
  const t = useTheme();
  const giv = from === 'giv';
  return (
    <View
      accessible
      accessibilityLabel={`Message from ${author}, ${formatDateTime(at)}. ${body}`}
      style={{
        alignSelf: giv ? 'flex-start' : 'flex-end',
        maxWidth: '88%',
        borderRadius: radius.lg,
        padding: space.lg,
        gap: space.xs,
        backgroundColor: giv ? t.surface : t.tint,
        borderWidth: giv ? 1 : 0,
        borderColor: t.line,
      }}
    >
      <AppText variant="small" style={{ fontWeight: '600' }}>
        {author} · {formatDateTime(at)}
      </AppText>
      <AppText>{body}</AppText>
    </View>
  );
}

function ReplyBox({ id }: { id: string }) {
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <TextField label="Reply to GIV" value={body} onChangeText={setBody} multiline error={error} />
      <Button
        icon="send"
        label={busy ? 'Sending…' : 'Send'}
        busy={busy}
        onPress={async () => {
          if (!body.trim()) return setError('Write a message before sending.');
          setBusy(true);
          setError('');
          try {
            await api.sendMessage(id, body);
            setBody('');
            AccessibilityInfo.announceForAccessibility('Message sent.');
          } catch (e) {
            setError(e instanceof ApiError ? e.message : 'Your message was not sent. Please try again.');
          } finally {
            setBusy(false);
          }
        }}
      />
    </Card>
  );
}

function WithdrawButton({ id }: { id: string }) {
  const withdraw = () => void api.withdrawRequest(id).catch(() => {});
  return (
    <Button
      variant="danger"
      label="Withdraw this request"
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
  );
}
