import { cn } from '@/lib/utils';

interface RatingBadgeProps {
  rating: string;
  className?: string;
}

const RATING_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  frio: {
    label: 'Frío',
    bg: 'bg-blue-100',
    text: 'text-blue-800',
  },
  tibio: {
    label: 'Tibio',
    bg: 'bg-yellow-100',
    text: 'text-yellow-800',
  },
  caliente: {
    label: 'Caliente',
    bg: 'bg-red-100',
    text: 'text-red-800',
  },
};

export function RatingBadge({ rating, className }: RatingBadgeProps) {
  if (!rating) return null;

  const config = RATING_CONFIG[rating] || RATING_CONFIG.frio;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
        config.bg,
        config.text,
        className
      )}
    >
      {config.label}
    </span>
  );
}

