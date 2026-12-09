import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fn } from '@/api/client';
import { useLive } from '@/api/live';
import type { SupportRequest } from '@/api/schema';
import { categoryIcon, ChatsCircleIcon, CheckCircleIcon, PlusIcon } from '@/components/icons';
import { Badge, Button, EmptyState, Fab, ListRow, Loading, Screen, Section, Segmented } from '@/components/ui';
import { labelOf, requestCategoryLabels, requestStatusLabels } from '@/content/options';
import { relativeDay } from '@/lib/dates';
import { hasNewReply, loadSeen } from '@/lib/registration';
import { space } from '@/theme';

type Filter = 'open' | 'finished';

export default function Requests() {
  // Live: new replies and status changes appear without refreshing.
  const live = useLive(fn.listRequests, {});
  const [, refresh] = useState(0);
  const [view, setView] = useState<Filter>('open');
  useEffect(() => void loadSeen().then(() => refresh((n) => n + 1)), []);
  const requests = live.data ?? (live.error ? [] : null);
  if (!requests) return <Loading label="Loading your requests" />;

  const active = requests.filter((r) => r.status === 'open' || r.status === 'in_progress');
  const closed = requests.filter((r) => r.status === 'resolved' || r.status === 'withdrawn');
  const shown = view === 'open' ? active : closed;
  const newRequest = () => router.push('/requests/new');

  return (
    <View style={{ flex: 1 }}>
      <Screen title="Requests" bottomSpace={112}>
        {requests.length === 0 ? (
          <EmptyState
            icon={ChatsCircleIcon}
            title="No requests yet"
            body="Need exam arrangements, help with your room or a device? Ask GIV here and follow every reply."
            action={<Button compact icon={PlusIcon} label="New request" onPress={newRequest} style={{ alignSelf: 'center', marginTop: space.md }} />}
          />
        ) : (
          <>
            <Segmented
              role="tab"
              label="Show requests"
              value={view}
              onChange={setView}
              options={[
                { value: 'open', label: `Open · ${active.length}` },
                { value: 'finished', label: `Finished · ${closed.length}` },
              ]}
            />
            {shown.length ? (
              <Section>
                {shown.map((r) => (
                  <RequestRow key={r.id} r={r} />
                ))}
              </Section>
            ) : (
              <EmptyState
                icon={view === 'open' ? CheckCircleIcon : ChatsCircleIcon}
                title={view === 'open' ? 'Nothing open' : 'Nothing finished yet'}
                body={view === 'open' ? 'You have no requests in progress.' : 'Requests GIV completes, or that you withdraw, appear here.'}
              />
            )}
          </>
        )}
      </Screen>
      {requests.length ? <Fab icon={PlusIcon} label="New request" onPress={newRequest} /> : null}
    </View>
  );
}

function RequestRow({ r }: { r: SupportRequest }) {
  const lastGiv = [...r.messages].reverse().find((m) => m.from === 'giv');
  const when = lastGiv ? `GIV replied ${relativeDay(lastGiv.at)}` : `Sent ${relativeDay(r.createdAt)}`;
  const isNew = hasNewReply(r);
  const status = requestStatusLabels[r.status].label;
  return (
    <ListRow
      icon={categoryIcon[r.category]}
      title={r.title}
      subtitle={`${status} · ${when}`}
      accessibilityLabel={`${r.title}. ${labelOf(requestCategoryLabels, r.category)}. ${status}. ${when}.${isNew ? ' New reply.' : ''}`}
      onPress={() => router.push(`/requests/${r.id}`)}
      trailing={isNew ? <Badge tone="new" label="New" /> : undefined}
    />
  );
}
