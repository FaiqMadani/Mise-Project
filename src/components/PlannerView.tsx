import { useMemo, useState, type DragEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Heart,
  Minus,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  MEAL_TYPES,
  type MealSlot,
  type MealType,
  type Recipe,
} from '../types';
import {
  formatWeekRangeLabel,
  getWeekDays,
  getWeekKey,
} from '../utils/scaling';
import { RecipeVisual } from './RecipeVisual';

interface PlannerViewProps {
  weekKey: string;
  recipes: Recipe[];
  mealSlots: MealSlot[];
  groceryItemCount: number;
  onShiftWeek: (delta: number) => void;
  onJumpToday: () => void;
  onAssignRecipe: (
    recipeId: string,
    dayIndex: number,
    mealType: MealType,
    servings?: number,
  ) => void;
  onMoveOrSwapSlot: (
    sourceSlotId: string,
    targetDayIndex: number,
    targetMealType: MealType,
  ) => void;
  onUpdateSlotServings: (slotId: string, servings: number) => void;
  onRemoveSlot: (slotId: string) => void;
  onClearWeek: () => void;
  onOpenRecipe: (recipe: Recipe, servings?: number) => void;
  onOpenGrocery: () => void;
  onToggleFavorite: (recipeId: string) => void;
  syncButton: React.ReactNode;
}

type TrayFilter = 'all' | 'favorites' | 'Breakfast' | 'Lunch' | 'Dinner';

const TRAY_FILTERS: { id: TrayFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favs' },
  { id: 'Breakfast', label: 'Bfast' },
  { id: 'Lunch', label: 'Lunch' },
  { id: 'Dinner', label: 'Dinner' },
];

export function PlannerView({
  weekKey,
  recipes,
  mealSlots,
  groceryItemCount,
  onShiftWeek,
  onJumpToday,
  onAssignRecipe,
  onMoveOrSwapSlot,
  onUpdateSlotServings,
  onRemoveSlot,
  onClearWeek,
  onOpenRecipe,
  onOpenGrocery,
  onToggleFavorite,
  syncButton,
}: PlannerViewProps) {
  const [search, setSearch] = useState('');
  const [trayFilter, setTrayFilter] = useState<TrayFilter>('all');
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<{
    dayIndex: number;
    mealType: MealType;
  } | null>(null);
  const [isTrayOpenMobile, setIsTrayOpenMobile] = useState(false);

  const days = useMemo(() => getWeekDays(weekKey), [weekKey]);
  const currentWeekKey = getWeekKey();
  const isCurrentWeek = weekKey === currentWeekKey;

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of recipes) map.set(r.id, r);
    return map;
  }, [recipes]);

  const slotMap = useMemo(() => {
    const map = new Map<string, MealSlot>();
    for (const slot of mealSlots) {
      map.set(`${slot.dayIndex}-${slot.mealType}`, slot);
    }
    return map;
  }, [mealSlots]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (trayFilter === 'favorites' && !r.favorite) return false;
      if (
        trayFilter !== 'all' &&
        trayFilter !== 'favorites' &&
        r.category !== trayFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [recipes, search, trayFilter]);

  const totalServings = useMemo(
    () => mealSlots.reduce((sum, s) => sum + s.servings, 0),
    [mealSlots],
  );

  const handleRecipeDragStart = (e: DragEvent, recipeId: string) => {
    e.dataTransfer.setData('application/x-mise-recipe', recipeId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleSlotDragStart = (e: DragEvent, slotId: string) => {
    e.dataTransfer.setData('application/x-mise-slot', slotId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCellDragOver = (e: DragEvent, cellKey: string) => {
    e.preventDefault();
    if (dragOverCell !== cellKey) {
      setDragOverCell(cellKey);
    }
  };

  const handleCellDrop = (
    e: DragEvent,
    dayIndex: number,
    mealType: MealType,
  ) => {
    e.preventDefault();
    setDragOverCell(null);
    const sourceSlotId = e.dataTransfer.getData('application/x-mise-slot');
    if (sourceSlotId) {
      onMoveOrSwapSlot(sourceSlotId, dayIndex, mealType);
      return;
    }
    const recipeId = e.dataTransfer.getData('application/x-mise-recipe');
    if (recipeId) {
      onAssignRecipe(recipeId, dayIndex, mealType);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DFE4E0]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1 bg-white border border-[#DFE4E0] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => onShiftWeek(-1)}
              aria-label="Previous week"
              className="w-8 h-8 rounded-md hover:bg-[#EFF2EF] flex items-center justify-center text-[#4A544E] hover:text-[#141816] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h1 className="px-3 text-base font-semibold text-[#141816] whitespace-nowrap tabular-nums">
              {formatWeekRangeLabel(weekKey)}
            </h1>
            <button
              type="button"
              onClick={() => onShiftWeek(1)}
              aria-label="Next week"
              className="w-8 h-8 rounded-md hover:bg-[#EFF2EF] flex items-center justify-center text-[#4A544E] hover:text-[#141816] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isCurrentWeek && (
            <button
              type="button"
              onClick={onJumpToday}
              className="px-3 py-1.5 text-xs font-medium text-[#166534] hover:bg-[#E8F1EB] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              This week
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#67726B] tabular-nums">
            <span data-testid="week-meal-count">
              {mealSlots.length} {mealSlots.length === 1 ? 'meal' : 'meals'} planned
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalServings} servings</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTrayOpenMobile((v) => !v)}
            className="lg:hidden px-3 py-2 text-xs font-medium bg-white border border-[#DFE4E0] rounded-lg text-[#141816] hover:bg-[#EFF2EF] whitespace-nowrap cursor-pointer"
          >
            {isTrayOpenMobile ? 'Hide recipes' : 'Recipe tray'}
          </button>

          {mealSlots.length > 0 && (
            <button
              type="button"
              onClick={onClearWeek}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#67726B] hover:text-[#991B1B] hover:bg-[#FEE2E2]/50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear week
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGrocery}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-[#DFE4E0] hover:border-[#166534]/40 text-[#141816] rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
          >
            <ShoppingBasket className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
            <span>Grocery ({groceryItemCount})</span>
          </button>

          {syncButton}
        </div>
      </div>

      {/* Main Split Workspace: Draggable Recipe Tray + 7-Day Calendar */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Draggable Recipe Tray */}
        <aside
          aria-label="Recipe tray"
          className={`w-full lg:w-[296px] shrink-0 bg-white border border-[#DFE4E0] rounded-xl overflow-hidden ${
            isTrayOpenMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="p-4 border-b border-[#DFE4E0] space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold text-[#141816]">
                Recipes
              </h2>
              <span className="text-xs text-[#67726B]">Drag onto calendar</span>
            </div>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#67726B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipes or ingredients"
                aria-label="Search recipe tray"
                className="w-full h-9 pl-8 pr-3 text-xs bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] placeholder:text-[#67726B] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
            </div>

            <div
              className="flex items-center justify-between gap-1"
              role="tablist"
              aria-label="Filter recipes in tray"
            >
              {TRAY_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={trayFilter === f.id}
                  onClick={() => setTrayFilter(f.id)}
                  className={`flex-1 px-1.5 py-1 text-xs font-medium rounded-md whitespace-nowrap text-center transition-colors cursor-pointer ${
                    trayFilter === f.id
                      ? 'bg-[#166534] text-white'
                      : 'text-[#4A544E] hover:bg-[#EFF2EF]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#EFF2EF] max-h-[calc(100vh-290px)] overflow-y-auto">
            {filteredRecipes.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#67726B]">
                No matching recipes.
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setTrayFilter('all');
                  }}
                  className="block mx-auto mt-2 text-[#166534] font-medium hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              filteredRecipes.map((recipe) => (
                <div
                  key={recipe.id}
                  draggable
                  data-testid={`tray-recipe-${recipe.id}`}
                  onDragStart={(e) => handleRecipeDragStart(e, recipe.id)}
                  className="group flex items-center gap-2.5 p-3 hover:bg-[#FAFBF9] transition-colors cursor-grab active:cursor-grabbing"
                >
                  <GripVertical
                    className="w-3.5 h-3.5 text-[#9CA6A0] group-hover:text-[#4A544E] shrink-0"
                    aria-hidden="true"
                  />
                  <RecipeVisual
                    src={recipe.imageUrl}
                    alt={recipe.title}
                    category={recipe.category}
                    compact
                    className="w-11 h-11 rounded-md shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe)}
                      className="text-left text-[13px] font-medium text-[#141816] hover:text-[#166534] leading-snug line-clamp-2 w-full cursor-pointer"
                    >
                      {recipe.title}
                    </button>
                    <div className="text-[11px] text-[#67726B] truncate tabular-nums mt-0.5">
                      {recipe.category} · {recipe.prepMinutes + recipe.cookMinutes}m · {recipe.baseServings} srv
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(recipe.id)}
                    aria-label={
                      recipe.favorite
                        ? `Remove ${recipe.title} from favorites`
                        : `Add ${recipe.title} to favorites`
                    }
                    className="p-1 rounded hover:bg-[#EFF2EF] text-[#9CA6A0] cursor-pointer shrink-0"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        recipe.favorite ? 'fill-[#B91C1C] text-[#B91C1C]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Desktop 7-Day × 3-Meal Calendar Grid */}
        <section
          aria-label="7-day meal calendar"
          className="hidden md:block flex-1 min-w-0 bg-white border border-[#DFE4E0] rounded-xl overflow-hidden"
        >
          <div className="grid grid-cols-[76px_repeat(7,minmax(0,1fr))] border-b border-[#DFE4E0] bg-[#FAFBF9]">
            <div className="p-3" aria-hidden="true" />
            {days.map((day) => (
              <div
                key={day.isoDate}
                className={`px-2 py-3 text-center border-l border-[#DFE4E0] ${
                  day.isToday ? 'bg-[#E8F1EB]/70' : ''
                }`}
              >
                <div
                  className={`text-xs font-medium ${
                    day.isToday ? 'text-[#166534]' : 'text-[#67726B]'
                  }`}
                >
                  {day.shortDay}
                </div>
                <div
                  className={`text-base font-semibold tabular-nums leading-tight mt-0.5 ${
                    day.isToday ? 'text-[#14532D]' : 'text-[#141816]'
                  }`}
                >
                  {day.dayNumber}
                </div>
              </div>
            ))}
          </div>

          <div className="divide-y divide-[#DFE4E0]">
            {MEAL_TYPES.map((mealType) => (
              <div
                key={mealType.id}
                className="grid grid-cols-[76px_repeat(7,minmax(0,1fr))] min-h-[146px]"
              >
                <div className="px-2.5 py-3 flex items-start justify-end bg-[#FAFBF9]">
                  <span className="text-xs font-medium text-[#67726B] mt-1">
                    {mealType.label}
                  </span>
                </div>

                {days.map((day) => {
                  const cellKey = `${day.dayIndex}-${mealType.id}`;
                  const slot = slotMap.get(cellKey);
                  const recipe = slot ? recipeById.get(slot.recipeId) : undefined;
                  const isOver = dragOverCell === cellKey;

                  return (
                    <div
                      key={cellKey}
                      data-testid={`calendar-cell-${day.dayIndex}-${mealType.id}`}
                      onDragOver={(e) => handleCellDragOver(e, cellKey)}
                      onDragLeave={() => {
                        if (dragOverCell === cellKey) setDragOverCell(null);
                      }}
                      onDrop={(e) => handleCellDrop(e, day.dayIndex, mealType.id)}
                      className={`border-l border-[#DFE4E0] p-1.5 flex flex-col transition-colors ${
                        isOver
                          ? 'bg-[#E8F1EB] ring-2 ring-inset ring-[#166534]'
                          : day.isToday
                            ? 'bg-[#FAFBF9]/60'
                            : 'bg-white'
                      }`}
                    >
                      {slot && recipe ? (
                        <article
                          draggable
                          data-testid={`slot-card-${day.dayIndex}-${mealType.id}`}
                          onDragStart={(e) => handleSlotDragStart(e, slot.id)}
                          className="group flex flex-col h-full bg-[#F6F7F6] hover:bg-[#EFF2EF]/90 border border-[#DFE4E0] rounded-lg overflow-hidden cursor-grab active:cursor-grabbing transition-colors"
                        >
                          <div className="relative h-14 bg-[#EFF2EF] shrink-0">
                            <RecipeVisual
                              src={recipe.imageUrl}
                              alt={recipe.title}
                              category={recipe.category}
                              compact
                              className="w-full h-full"
                            />
                            <button
                              type="button"
                              onClick={() => onRemoveSlot(slot.id)}
                              aria-label={`Remove ${recipe.title} from ${day.shortDay} ${mealType.label}`}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white/90 text-[#4A544E] hover:text-[#B91C1C] hover:bg-white opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="p-2 flex flex-col flex-1 justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenRecipe(recipe, slot.servings)}
                              className="text-left text-xs font-medium text-[#141816] hover:text-[#166534] leading-snug line-clamp-2 cursor-pointer"
                            >
                              {recipe.title}
                            </button>

                            <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#DFE4E0]/80">
                              <span className="text-[11px] text-[#67726B] tabular-nums">
                                {slot.servings} srv
                              </span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSlotServings(
                                      slot.id,
                                      Math.max(
                                        FIELD_LIMITS.MIN_SERVINGS,
                                        slot.servings - 1,
                                      ),
                                    )
                                  }
                                  aria-label={`Decrease servings for ${recipe.title} on ${day.shortDay} ${mealType.label}`}
                                  className="w-5 h-5 rounded hover:bg-white border border-transparent hover:border-[#DFE4E0] flex items-center justify-center text-[#4A544E] cursor-pointer"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSlotServings(
                                      slot.id,
                                      Math.min(
                                        FIELD_LIMITS.MAX_SERVINGS,
                                        slot.servings + 1,
                                      ),
                                    )
                                  }
                                  aria-label={`Increase servings for ${recipe.title} on ${day.shortDay} ${mealType.label}`}
                                  className="w-5 h-5 rounded hover:bg-white border border-transparent hover:border-[#DFE4E0] flex items-center justify-center text-[#4A544E] cursor-pointer"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPickerTarget({
                              dayIndex: day.dayIndex,
                              mealType: mealType.id,
                            })
                          }
                          aria-label={`Add meal to ${day.shortDay} ${mealType.label}`}
                          className="w-full h-full min-h-[126px] rounded-lg border border-dashed border-transparent hover:border-[#CBD3CD] hover:bg-[#FAFBF9] flex flex-col items-center justify-center gap-1 text-[#9CA6A0] hover:text-[#166534] transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span className="text-[11px] font-medium">Add</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Mobile Agenda View (No horizontal overflow on 390px) */}
        <section
          aria-label="Weekly meal schedule"
          className="md:hidden w-full space-y-3"
        >
          {days.map((day) => (
            <div
              key={day.isoDate}
              className="bg-white border border-[#DFE4E0] rounded-xl overflow-hidden"
            >
              <div
                className={`px-4 py-2.5 border-b border-[#DFE4E0] flex items-baseline justify-between ${
                  day.isToday ? 'bg-[#E8F1EB]/70' : 'bg-[#FAFBF9]'
                }`}
              >
                <span className="text-sm font-semibold text-[#141816]">
                  {day.shortDay}, {day.monthShort} {day.dayNumber}
                </span>
                {day.isToday && (
                  <span className="text-xs font-medium text-[#166534]">Today</span>
                )}
              </div>
              <div className="divide-y divide-[#EFF2EF]">
                {MEAL_TYPES.map((mealType) => {
                  const slot = slotMap.get(`${day.dayIndex}-${mealType.id}`);
                  const recipe = slot ? recipeById.get(slot.recipeId) : undefined;
                  return (
                    <div
                      key={mealType.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <span className="text-xs font-medium text-[#67726B] w-16 shrink-0">
                        {mealType.label}
                      </span>
                      {slot && recipe ? (
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenRecipe(recipe, slot.servings)}
                            className="text-left text-sm font-medium text-[#141816] truncate cursor-pointer"
                          >
                            {recipe.title}
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs text-[#67726B] tabular-nums">
                              {slot.servings} srv
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveSlot(slot.id)}
                              aria-label={`Remove ${recipe.title} from ${day.shortDay} ${mealType.label}`}
                              className="w-7 h-7 rounded-md hover:bg-[#EFF2EF] flex items-center justify-center text-[#67726B] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPickerTarget({
                              dayIndex: day.dayIndex,
                              mealType: mealType.id,
                            })
                          }
                          className="text-xs font-medium text-[#166534] hover:underline py-1 cursor-pointer"
                        >
                          + Add meal
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Quick-Assign Modal for empty calendar slots (keyboard/touch alternative to drag-and-drop) */}
      {pickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141816]/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-assign-title"
          onClick={() => setPickerTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-[#DFE4E0] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#DFE4E0]">
              <h3
                id="quick-assign-title"
                className="font-display text-lg font-semibold text-[#141816]"
              >
                Add to {days[pickerTarget.dayIndex]?.shortDay}{' '}
                {MEAL_TYPES.find((m) => m.id === pickerTarget.mealType)?.label}
              </h3>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                aria-label="Close meal picker"
                className="w-8 h-8 rounded-lg hover:bg-[#EFF2EF] flex items-center justify-center text-[#4A544E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-[#EFF2EF] max-h-96 overflow-y-auto">
              {recipes.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => {
                    onAssignRecipe(
                      recipe.id,
                      pickerTarget.dayIndex,
                      pickerTarget.mealType,
                    );
                    setPickerTarget(null);
                  }}
                  className="w-full flex items-center gap-3 px-5 py-3 hover:bg-[#FAFBF9] text-left transition-colors cursor-pointer"
                >
                  <RecipeVisual
                    src={recipe.imageUrl}
                    alt={recipe.title}
                    category={recipe.category}
                    compact
                    className="w-10 h-10 rounded-md shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#141816] truncate">
                      {recipe.title}
                    </div>
                    <div className="text-xs text-[#67726B] tabular-nums">
                      {recipe.category} · {recipe.prepMinutes + recipe.cookMinutes} min · {recipe.baseServings} servings
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
