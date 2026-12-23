import { cn } from '@/utils/cn';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = 'dark',
  showTagline = false,
  compact = false,
  className,
}: BrandLogoProps) {
  const isLight = variant === 'light';

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs ring-1 ring-white/15">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M7 7H25L22 16L25 25H7L10 16L7 7Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M16 7V25" stroke="#B47B38" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col">
          <span
            className={cn(
              'font-display text-base font-bold leading-none tracking-tight',
              isLight ? 'text-white' : 'text-primary'
            )}
          >
            Keystone
          </span>
          {showTagline && (
            <span
              className={cn(
                'mt-0.5 text-[11px] font-medium leading-none',
                isLight ? 'text-slate-300' : 'text-muted-foreground'
              )}
            >
              Real Estate Platform
            </span>
          )}
        </div>
      )}
    </div>
  );
}
