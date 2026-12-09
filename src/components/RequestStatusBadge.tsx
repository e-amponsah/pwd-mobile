import type { RequestStatus } from '@/api/schema';
import { requestStatusLabels } from '@/content/options';
import { CheckCircleIcon, ClockIcon, MinusCircleIcon, PaperPlaneTiltIcon } from './icons';
import { Badge } from './ui';

const icons = { open: PaperPlaneTiltIcon, in_progress: ClockIcon, resolved: CheckCircleIcon, withdrawn: MinusCircleIcon } as const;

/** Status pill: colour plus icon plus words, so it never relies on colour alone. */
export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const s = requestStatusLabels[status];
  return <Badge tone={s.tone} icon={icons[status]} label={s.label} />;
}
