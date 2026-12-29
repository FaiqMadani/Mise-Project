import { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  Heart,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DAY_LABELS,
  FIELD_LIMITS,
  MEAL_TYPES,
  type MealType,
  type Recipe,
} from '../types';
import { formatAmountWithUnit, scaleAmount } from '../utils/scaling';
import { RecipeVisual } from './RecipeVisual';

interface RecipeDetailDrawerProps {
  recipe: Recipe | null;
  initialServings?: number;
  onClose: () => void;
  onToggleFavorite: (recipeId: string) => void;
  onEdit: (recipe: Recipe) => void;
  onDelete: (recipeId: string) => void;
  onSchedule: (
    recipeId: string,
    dayIndex: number,
    mealType: MealType,
    servings: number,
  ) => void;
}

const QUICK_MULTIPLIERS = [0.5, 1, 1.5, 2, 3];

export function RecipeDetailDrawer({
  recipe,
  initialServings,
  onClose,
  onToggleFavorite,
  onEdit,
  onDelete,
  onSchedule,
}: RecipeDetailDrawerProps) {
  const [servings, setServings] = useState(4);
  const [targetDay, setTargetDay] = useState(0);
  const [targetMeal, setTargetMeal] = useState<MealType>('dinner');
  const [scheduledToast, setScheduledToast] = useState(false);

  useEffect(() => {
    if (recipe) {
      setServings(initialServings ?? recipe.baseServings);
      if (recipe.category === 'Breakfast') setTargetMeal('breakfast');
      else if (recipe.category === 'Lunch') setTargetMeal('lunch');
      else setTargetMeal('dinner');
      setScheduledToast(false);
    }
  }, [recipe, initialServings]);

  useEffect(() => {
    if (!recipe) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [recipe, onClose]);

  if (!recipe) return null;

  const scaleFactor = servings / recipe.baseServings;
  const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;
  const isScaled = Math.abs(servings - recipe.baseServings) > 0.01;

  const handleScheduleClick = () => {
    onSchedule(recipe.id, targetDay, targetMeal, servings);
    setScheduledToast(true);
    window.setTimeout(() => setScheduledToast(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141816]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl flex flex-col border-l border-[#DFE4E0]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top image header */}
        <div className="relative h-56 shrink-0 bg-[#EFF2EF]">
          <RecipeVisual
            src={recipe.imageUrl}
            alt={recipe.title}
            category={recipe.category}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 text-[#141816] hover:bg-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-6 right-6 text-white">
            <div className="flex items-center gap-2 text-xs text-white/85 mb-1">
              <span>{recipe.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" aria-hidden="true" />
                {totalMinutes} min total
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Base {recipe.baseServings} servings</span>
            </div>
            <h2
              id="recipe-drawer-title"
              className="font-display text-2xl font-semibold leading-tight tracking-tight"
            >
              {recipe.title}
            </h2>
          </div>
        </div>

        {/* Action row */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#DFE4E0] bg-[#FAFBF9]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(recipe.id)}
              aria-label={
                recipe.favorite
                  ? `Remove ${recipe.title} from favorites`
                  : `Add ${recipe.title} to favorites`
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                recipe.favorite
                  ? 'bg-[#FEE2E2]/70 text-[#B91C1C]'
                  : 'text-[#4A544E] hover:bg-[#EFF2EF]'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${recipe.favorite ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              {recipe.favorite ? 'Favorite' : 'Save favorite'}
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(recipe)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A544E] hover:text-[#141816] hover:bg-[#EFF2EF] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(recipe.id)}
              aria-label={`Delete ${recipe.title}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>

        {/* Main body */}
        <div className="flex-1 px-6 py-6 space-y-7">
          {/* Dynamic Serving Scaler */}
          <section aria-label="Scale ingredients by serving count">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DFE4E0]">
              <div>
                <h3 className="text-sm font-semibold text-[#141816]">
                  Scale by servings
                </h3>
                <p className="text-xs text-[#67726B] mt-0.5 tabular-nums">
                  {isScaled
                    ? `Scaled to ${Number.isInteger(scaleFactor) ? scaleFactor : scaleFactor.toFixed(2).replace(/\.00$/, '').replace(/0$/, '')}× the base ${recipe.baseServings}-serving recipe`
                    : `Showing base yield (${recipe.baseServings} servings)`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setServings((s) => Math.max(FIELD_LIMITS.MIN_SERVINGS, s - 1))
                  }
                  aria-label="Decrease servings"
                  className="w-9 h-9 rounded-lg border border-[#DFE4E0] bg-white hover:bg-[#EFF2EF] flex items-center justify-center text-[#141816] transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  data-testid="drawer-serving-count"
                  className="w-14 text-center font-mono text-base font-semibold text-[#141816] tabular-nums"
                >
                  {servings}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setServings((s) => Math.min(FIELD_LIMITS.MAX_SERVINGS, s + 1))
                  }
                  aria-label="Increase servings"
                  className="w-9 h-9 rounded-lg border border-[#DFE4E0] bg-white hover:bg-[#EFF2EF] flex items-center justify-center text-[#141816] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 pt-3 flex-wrap">
              <span className="text-xs text-[#67726B] mr-1">Quick scale:</span>
              {QUICK_MULTIPLIERS.map((mult) => {
                const target = Math.max(1, Math.min(24, Math.round(recipe.baseServings * mult)));
                const isActive = servings === target;
                return (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setServings(target)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#EFF2EF] text-[#4A544E] hover:text-[#141816]'
                    }`}
                  >
                    {mult === 0.5 ? '½×' : mult === 1.5 ? '1½×' : `${mult}×`}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Scaled Ingredients */}
          <section>
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#141816]">Ingredients</h3>
              <span className="text-xs text-[#67726B] tabular-nums">
                {recipe.ingredients.length} items
              </span>
            </div>
            <ul
              data-testid="drawer-ingredients-list"
              className="divide-y divide-[#EFF2EF] border-t border-b border-[#DFE4E0]"
            >
              {recipe.ingredients.map((ing, idx) => {
                const scaled = scaleAmount(ing.amount, recipe.baseServings, servings);
                const formatted = formatAmountWithUnit(scaled, ing.unit);
                return (
                  <li
                    key={`${ing.name}-${idx}`}
                    className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        className={`font-mono font-medium tabular-nums shrink-0 ${
                          isScaled ? 'text-[#166534]' : 'text-[#141816]'
                        }`}
                      >
                        {formatted}
                      </span>
                      <span className="text-[#141816] truncate">{ing.name}</span>
                    </div>
                    <span className="text-xs text-[#67726B] shrink-0">
                      {ing.category}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Preparation Steps */}
          {recipe.steps.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-[#141816] mb-3">Method</h3>
              <ol className="space-y-3">
                {recipe.steps.map((step, idx) => (
                  <li key={idx} className="flex gap-3 text-sm leading-relaxed">
                    <span className="font-mono text-xs font-medium text-[#67726B] tabular-nums pt-0.5 w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="text-[#37403B]">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Notes */}
          {recipe.notes.trim() && (
            <section className="pt-2 border-t border-[#DFE4E0]">
              <h3 className="text-xs font-semibold text-[#67726B] mb-1.5">
                Prep & storage notes
              </h3>
              <p className="text-sm text-[#4A544E] leading-relaxed">{recipe.notes}</p>
            </section>
          )}
        </div>

        {/* Sticky schedule bar */}
        <div className="sticky bottom-0 border-t border-[#DFE4E0] bg-white px-6 py-4 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-[210px]">
            <label htmlFor="schedule-day" className="sr-only">
              Select day
            </label>
            <select
              id="schedule-day"
              value={targetDay}
              onChange={(e) => setTargetDay(Number(e.target.value))}
              className="flex-1 h-10 px-2.5 text-sm bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
            >
              {DAY_LABELS.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
            <label htmlFor="schedule-meal" className="sr-only">
              Select meal slot
            </label>
            <select
              id="schedule-meal"
              value={targetMeal}
              onChange={(e) => setTargetMeal(e.target.value as MealType)}
              className="flex-1 h-10 px-2.5 text-sm bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
            >
              {MEAL_TYPES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleScheduleClick}
            className="h-10 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            {scheduledToast ? 'Added to calendar' : `Add ${servings} srv`}
          </button>
        </div>
      </div>
    </div>
  );
}
