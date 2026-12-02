import type { RequestStatus } from '@/api/schema';
import { requestStatusLabels } from '@/content/options';
import { Badge } from './ui';

const icons = { open: 'paper-plane-outline', in_progress: 'time-outline', resolved: 'checkmark-circle', withdrawn: 'remove-circle-outline' } as const;

/** Status pill: colour plus icon plus words, so it never relies on colour alone. */
export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const s = requestStatusLabels[status];
  return <Badge tone={s.tone} icon={icons[status]} label={s.label} />;
}
