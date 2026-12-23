import { StatusBadge } from '@/components/common/StatusBadge';
import { AVAILABILITY_STATUS_META } from '@/constants/marketplace';
import type { PropertyAvailabilityStatus } from '@/types/property';

interface PropertyStatusIndicatorProps {
  status: PropertyAvailabilityStatus;
  className?: string;
}

export function PropertyStatusIndicator({ status, className }: PropertyStatusIndicatorProps) {
  const meta = AVAILABILITY_STATUS_META[status];
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}
