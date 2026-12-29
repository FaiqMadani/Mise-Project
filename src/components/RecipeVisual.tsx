import { useState } from 'react';
import { Soup, UtensilsCrossed } from 'lucide-react';
import type { RecipeCategory } from '../types';

interface RecipeVisualProps {
  src?: string;
  alt: string;
  category: RecipeCategory;
  className?: string;
  compact?: boolean;
}

const FALLBACK_STYLES: Record<RecipeCategory, { bg: string; ink: string; label: string }> = {
  Breakfast: { bg: 'bg-[#ECEEE9]', ink: 'text-[#3B4A3F]', label: 'Morning table' },
  Lunch: { bg: 'bg-[#E7EFEA]', ink: 'text-[#1F4A32]', label: 'Midday prep' },
  Dinner: { bg: 'bg-[#EAECE8]', ink: 'text-[#2F3E35]', label: 'Evening plate' },
  Snack: { bg: 'bg-[#F0EFEA]', ink: 'text-[#4F4A3C]', label: 'Pantry jar' },
};

export function RecipeVisual({
  src,
  alt,
  category,
  className = '',
  compact = false,
}: RecipeVisualProps) {
  const [failed, setFailed] = useState(false);
  const style = FALLBACK_STYLES[category] ?? FALLBACK_STYLES.Dinner;

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${style.bg} ${style.ink} flex flex-col items-center justify-center relative overflow-hidden select-none ${className}`}
      >
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(currentColor 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        {compact ? (
          <UtensilsCrossed className="w-4 h-4 opacity-70 relative z-10" aria-hidden="true" />
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
            <Soup className="w-7 h-7 opacity-65 stroke-[1.5]" aria-hidden="true" />
            <span className="font-display text-sm font-medium tracking-tight opacity-85 line-clamp-1">
              {alt}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
