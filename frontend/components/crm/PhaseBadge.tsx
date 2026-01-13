import { cn } from '@/lib/utils';

interface PhaseBadgeProps {
  phase: string;
  className?: string;
}

const PHASE_CONFIG: Record<string, { label: string; bg: string; text: string; border: string }> = {
  informacion: {
    label: 'Información',
    bg: 'bg-gray-50',
    text: 'text-gray-700',
    border: 'border-gray-200',
  },
  interesado: {
    label: 'Interesado',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
  },
  cotizado: {
    label: 'Cotizado',
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
  },
  cliente: {
    label: 'Cliente',
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
  },
  seguimiento: {
    label: 'Seguimiento',
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
  },
  inactivo: {
    label: 'Inactivo',
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
  },
};

export function PhaseBadge({ phase, className }: PhaseBadgeProps) {
  const config = PHASE_CONFIG[phase] || PHASE_CONFIG.informacion;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        config.bg,
        config.text,
        config.border,
        className
      )}
    >
      {config.label}
    </span>
  );
}

