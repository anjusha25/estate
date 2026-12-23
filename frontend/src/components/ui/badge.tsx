import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary-soft text-secondary',
        outline: 'border-border bg-surface text-foreground',
        muted: 'border-border bg-muted text-muted-foreground',
        success: 'border-[#A7F3D0] bg-success-soft text-success-foreground',
        warning: 'border-[#FDE68A] bg-warning-soft text-warning-foreground',
        destructive: 'border-[#FECACA] bg-destructive-soft text-destructive',
        info: 'border-[#BAE6FD] bg-info-soft text-info-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
