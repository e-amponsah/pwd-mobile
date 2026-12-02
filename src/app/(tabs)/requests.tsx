import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fn } from '@/api/client';
import { useLive } from '@/api/live';
import type { SupportRequest } from '@/api/schema';
import { AppText, Badge, Button, Card, Loading, RowLink, Screen } from '@/components/ui';
import { RequestStatusBadge } from '@/components/RequestStatusBadge';
import { labelOf, requestCategoryLabels } from '@/content/options';
import { relativeDay } from '@/lib/dates';
import { hasNewReply, loadSeen } from '@/lib/registration';
import { space } from '@/theme';

export default function Requests() {
  // Live: new replies and status changes appear without refreshing.
  const live = useLive(fn.listRequests, {});
  const [, refresh] = useState(0);
  useEffect(() => void loadSeen().then(() => refresh((n) => n + 1)), []);
  const requests = live.data ?? (live.error ? [] : null);
  if (!requests) return <Loading label="Loading your requests" />;

  const active = requests.filter((r) => r.status === 'open' || r.status === 'in_progress');
  const closed = requests.filter((r) => r.status === 'resolved' || r.status === 'withdrawn');

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <AppText variant="title">Support requests</AppText>
        <AppText muted>Ask GIV for something specific, like exam arrangements or help with your room, and follow it here.</AppText>
      </View>
      <Button icon="add" label="New request" onPress={() => router.push('/requests/new')} />

      {requests.length === 0 ? (
        <Card>
          <AppText variant="heading">No requests yet</AppText>
          <AppText muted>When you need something from the GIV Office, send a request. You will see every reply here.</AppText>
        </Card>
      ) : (
        <>
          <List title="Open" items={active} empty="You have no open requests." />
          {closed.length ? <List title="Finished" items={closed} /> : null}
        </>
      )}
    </Screen>
  );
}

function List({ title, items, empty }: { title: string; items: SupportRequest[]; empty?: string }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="heading">
        {title} ({items.length})
      </AppText>
      {items.length === 0 ? (
        <AppText muted>{empty}</AppText>
      ) : (
        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          {items.map((r) => {
            const lastGiv = [...r.messages].reverse().find((m) => m.from === 'giv');
            const when = lastGiv ? `GIV replied ${relativeDay(lastGiv.at)}` : `Sent ${relativeDay(r.createdAt)}`;
            const isNew = hasNewReply(r);
            return (
              <RowLink
                key={r.id}
                title={r.title}
                subtitle={`${labelOf(requestCategoryLabels, r.category)} · ${when}`}
                accessibilityLabel={`${r.title}. ${labelOf(requestCategoryLabels, r.category)}. ${when}.${isNew ? ' New reply.' : ''}`}
                onPress={() => router.push(`/requests/${r.id}`)}
                right={
                  <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                    <RequestStatusBadge status={r.status} />
                    {isNew ? <Badge tone="new" icon="chatbubble-ellipses" label="New reply" /> : null}
                  </View>
                }
              />
            );
          })}
        </Card>
      )}
    </View>
  );
}
