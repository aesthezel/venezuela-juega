import { GameStatus } from '@/types';
import { JSX } from 'preact/jsx-runtime';

type Variant = 'solid' | 'soft' | 'outline';
type Size = 'xs' | 'sm' | 'md' | 'lg';

export interface StatusBadgeProps {
  status: GameStatus;
  className?: string;
  variant?: Variant;
  size?: Size;
  colorMap?: Partial<Record<GameStatus, string>>;
}

interface StatusStyleConfig {
  solid: string;
  soft: string;
  outline: string;
}

// Combinaciones validadas >= 4.5:1 (WCAG AA) en las tres variantes sobre vj-bg / vj-surface
const STATUS_CONFIG: Record<GameStatus, StatusStyleConfig> = {
  [GameStatus.RELEASED]: {
    solid: 'bg-vj-lime text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-lime/15 text-vj-lime border-vj-lime/40',
    outline: 'bg-transparent text-vj-lime border-vj-lime/70',
  },
  [GameStatus.RELEASED_DEMO]: {
    solid: 'bg-vj-cyan text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-cyan/15 text-vj-cyan border-vj-cyan/40',
    outline: 'bg-transparent text-vj-cyan border-vj-cyan/70',
  },
  [GameStatus.IN_DEVELOPMENT]: {
    solid: 'bg-vj-yellow text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-yellow/15 text-vj-yellow border-vj-yellow/40',
    outline: 'bg-transparent text-vj-yellow border-vj-yellow/70',
  },
  [GameStatus.EARLY_ACCESS]: {
    solid: 'bg-vj-cyan text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-cyan/15 text-vj-cyan border-vj-cyan/40',
    outline: 'bg-transparent text-vj-cyan border-vj-cyan/70',
  },
  [GameStatus.PROTOTYPE]: {
    solid: 'bg-vj-text-soft text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-surface-2 text-vj-text-soft border-vj-border',
    outline: 'bg-transparent text-vj-text-soft border-vj-text-soft/70',
  },
  [GameStatus.ON_HOLD]: {
    solid: 'bg-vj-muted text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-surface-2 text-vj-muted border-vj-border',
    outline: 'bg-transparent text-vj-muted border-vj-muted/70',
  },
  [GameStatus.CANCELED]: {
    solid: 'bg-vj-red text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-red/15 text-[#FF8A95] border-vj-red/45',
    outline: 'bg-transparent text-[#FF8A95] border-vj-red/70',
  },
  [GameStatus.LOST_MEDIA]: {
    solid: 'bg-vj-magenta text-vj-ink border-transparent shadow-sm',
    soft: 'bg-vj-magenta/15 text-[#FF8CE0] border-vj-magenta/45',
    outline: 'bg-transparent text-[#FF8CE0] border-vj-magenta/70',
  },
  [GameStatus.RECOVERED]: {
    solid: 'bg-[#2563EB] text-white border-transparent shadow-sm',
    soft: 'bg-vj-blue/20 text-vj-cyan border-vj-blue/50',
    outline: 'bg-transparent text-vj-cyan border-vj-cyan/70',
  },
  [GameStatus.UNKNOWN]: {
    solid: 'bg-vj-surface-2 text-vj-text border-vj-border shadow-sm',
    soft: 'bg-vj-surface-2 text-vj-text-soft border-vj-border',
    outline: 'bg-transparent text-vj-text-soft border-vj-border',
  },
};

const sizeClasses: Record<Size, string> = {
  xs: 'px-2 py-0.5 text-xs leading-tight',
  sm: 'px-2.5 py-1 text-xs leading-tight',
  md: 'px-3 py-1.5 text-sm leading-tight',
  lg: 'px-4 py-2 text-base leading-tight',
};

export default function StatusBadge({
  status,
  className = '',
  variant = 'solid',
  size = 'md',
  colorMap,
}: StatusBadgeProps): JSX.Element {
  const customBg = colorMap?.[status];
  const config = STATUS_CONFIG[status] || STATUS_CONFIG[GameStatus.UNKNOWN];
  const variantClasses = customBg
    ? variant === 'solid'
      ? `${customBg} text-vj-ink border-transparent shadow-sm`
      : config[variant]
    : config[variant];

  return (
    <span
      className={`inline-flex items-center justify-center rounded-vj-sm border font-bold uppercase tracking-wider ${sizeClasses[size]} ${variantClasses} ${className}`}
    >
      {status}
    </span>
  );
}