import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface LoadingIndicatorProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

export function LoadingIndicator({ label = 'Loading...', size = 'md', className }: LoadingIndicatorProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 text-sm text-muted-foreground', className)}>
      <Loader2 className={cn('animate-spin text-primary', SIZE_MAP[size])} />
      {label && <span>{label}</span>}
    </div>
  );
}
