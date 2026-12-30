import { Link } from 'wouter';
import { cn } from '@/lib/utils';

// Exact master artwork extracted from FleetWala-Android/android/app/src/main/res/drawable/fleetwala.xml
export const FW_LOGO_PATH =
  'M21,36H45V43H29V51H42V58H29V72H21Z M47,36H55L60,59L65,40H72L77,59L82,36H90L81,72H74L68,52L63,72H56Z';

export const SUPPORT_EMAIL = 'ankulpal983@gmail.com';
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

export function FleetWalaMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 108 108"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="FleetWala logo"
      className={cn('shrink-0', className)}
    >
      <rect x="0" y="0" width="108" height="108" rx="24" fill="#FFCE36" />
      <path fill="#14233F" d={FW_LOGO_PATH} />
    </svg>
  );
}

export function FleetWalaWordmark({
  href = '/',
  dark = false,
  size = 34,
  className,
}: {
  href?: string;
  dark?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn('inline-flex items-center gap-2 shrink-0 min-w-0', className)}
      data-testid="link-home-logo"
    >
      <FleetWalaMark size={size} />
      <span
        className={cn(
          'font-display text-lg font-extrabold tracking-tight md:text-xl whitespace-nowrap',
          dark ? 'text-white' : 'text-[#14233F]',
        )}
      >
        FleetWala
      </span>
    </Link>
  );
}
