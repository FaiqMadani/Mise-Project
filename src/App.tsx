import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Plus } from 'lucide-react';
import {
  type AppView,
  type CompiledGroceryItem,
  type CustomGroceryItem,
  type GroceryAisle,
  type MealSlot,
  type MealType,
  type Recipe,
  type RecipeDraft,
} from './types';
import {
  compileGroceryList,
  getWeekKey,
  makeSlotDocId,
  shiftWeekKey,
} from './utils/scaling';
import {
  buildSeedCustomGrocery,
  buildSeedMealSlots,
  SEED_RECIPES,
} from './data/seedRecipes';
import { auth, signInWithGoogle, signOutUser } from './firebase/client';
import {
  deleteCustomGroceryDoc,
  deleteMealSlotDoc,
  deleteRecipeDoc,
  fetchUserRecipes,
  fetchWeekCustomGrocery,
  fetchWeekGroceryChecks,
  fetchWeekMealSlots,
  importWorkspaceToCloud,
  saveCustomGroceryDoc,
  saveRecipeDoc,
  setGroceryCheckDoc,
  toggleRecipeFavoriteDoc,
  updateMealSlotServingsDoc,
  upsertMealSlotDoc,
} from './firebase/repository';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlannerView } from './components/PlannerView';
import { RecipesView } from './components/RecipesView';
import { GroceryView } from './components/GroceryView';
import { RecipeDetailDrawer } from './components/RecipeDetailDrawer';
import { RecipeEditorModal } from './components/RecipeEditorModal';
import { SyncPopover } from './components/SyncPopover';

const LS_KEYS = {
  recipes: 'mise_recipes_v1',
  mealSlots: 'mise_meal_slots_v1',
  customGrocery: 'mise_custom_grocery_v1',
  checkedMap: 'mise_checked_map_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function makeSlugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function MiseApp() {
  const initialWeek = useMemo(() => getWeekKey(), []);
  const [view, setView] = useState<AppView>('planner');
  const [weekKey, setWeekKey] = useState<string>(initialWeek);

  // Auth / Sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  // Local workspace state (persists in localStorage when signed out)
  const [recipes, setRecipes] = useState<Recipe[]>(() =>
    readStorage<Recipe[]>(LS_KEYS.recipes, SEED_RECIPES),
  );
  const [allMealSlots, setAllMealSlots] = useState<MealSlot[]>(() =>
    readStorage<MealSlot[]>(
      LS_KEYS.mealSlots,
      buildSeedMealSlots(initialWeek, 'local'),
    ),
  );
  const [allCustomGrocery, setAllCustomGrocery] = useState<CustomGroceryItem[]>(() =>
    readStorage<CustomGroceryItem[]>(
      LS_KEYS.customGrocery,
      buildSeedCustomGrocery(initialWeek, 'local'),
    ),
  );
  const [allCheckedMaps, setAllCheckedMaps] = useState<
    Record<string, Record<string, boolean>>
  >(() => readStorage<Record<string, Record<string, boolean>>>(LS_KEYS.checkedMap, {}));

  // Modal / Drawer state
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [activeRecipeServings, setActiveRecipeServings] = useState<
    number | undefined
  >(undefined);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  // Persist local guest state to localStorage
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(LS_KEYS.recipes, JSON.stringify(recipes));
    } catch {
      // Ignore storage quota issues
    }
  }, [recipes, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(LS_KEYS.mealSlots, JSON.stringify(allMealSlots));
    } catch {
      // Ignore
    }
  }, [allMealSlots, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(
        LS_KEYS.customGrocery,
        JSON.stringify(allCustomGrocery),
      );
    } catch {
      // Ignore
    }
  }, [allCustomGrocery, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(LS_KEYS.checkedMap, JSON.stringify(allCheckedMaps));
    } catch {
      // Ignore
    }
  }, [allCheckedMaps, user]);

  // Listen for Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadCloudData = useCallback(
    async (uid: string, targetWeek: string) => {
      setSyncing(true);
      setSyncMessage('');
      try {
        const [cloudRecipes, cloudSlots, cloudCustom, cloudChecks] =
          await Promise.all([
            fetchUserRecipes(uid),
            fetchWeekMealSlots(uid, targetWeek),
            fetchWeekCustomGrocery(uid, targetWeek),
            fetchWeekGroceryChecks(uid, targetWeek),
          ]);
        setRecipes(cloudRecipes);
        setAllMealSlots(cloudSlots);
        setAllCustomGrocery(cloudCustom);
        setAllCheckedMaps((prev) => ({ ...prev, [targetWeek]: cloudChecks }));
      } catch (err) {
        setSyncMessage(
          err instanceof Error ? 'Unable to load cloud data.' : 'Sync failed.',
        );
      } finally {
        setSyncing(false);
      }
    },
    [],
  );

  // When authenticated or switching weeks in cloud mode, load that week cleanly
  useEffect(() => {
    if (!authReady || !user) return;
    void loadCloudData(user.uid, weekKey);
  }, [authReady, user, weekKey, loadCloudData]);

  // Derived week slices
  const weekMealSlots = useMemo(
    () => allMealSlots.filter((s) => s.weekKey === weekKey),
    [allMealSlots, weekKey],
  );
  const weekCustomGrocery = useMemo(
    () => allCustomGrocery.filter((i) => i.weekKey === weekKey),
    [allCustomGrocery, weekKey],
  );
  const weekCheckedMap = useMemo(
    () => allCheckedMaps[weekKey] ?? {},
    [allCheckedMaps, weekKey],
  );

  const compiledGroceryGroups = useMemo(
    () =>
      compileGroceryList(
        weekMealSlots,
        recipes,
        weekCustomGrocery,
        weekCheckedMap,
      ),
    [weekMealSlots, recipes, weekCustomGrocery, weekCheckedMap],
  );

  const groceryItemCount = useMemo(
    () => compiledGroceryGroups.reduce((acc, g) => acc + g.items.length, 0),
    [compiledGroceryGroups],
  );

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === activeRecipeId) ?? null,
    [recipes, activeRecipeId],
  );

  // ---------- Handlers ----------

  const handleOpenRecipe = (recipe: Recipe, servings?: number) => {
    setActiveRecipeId(recipe.id);
    setActiveRecipeServings(servings);
  };

  const handleSaveRecipe = async (draft: RecipeDraft, existingId?: string) => {
    const ownerId = user?.uid ?? 'local';
    const isNew = !existingId;
    const recipe: Recipe = {
      id: existingId ?? makeSlugId('recipe'),
      ownerId,
      title: draft.title,
      category: draft.category,
      prepMinutes: draft.prepMinutes,
      cookMinutes: draft.cookMinutes,
      baseServings: draft.baseServings,
      imageUrl: draft.imageUrl,
      favorite: draft.favorite,
      notes: draft.notes,
      ingredients: draft.ingredients,
      steps: draft.steps,
    };

    setRecipes((prev) =>
      isNew ? [recipe, ...prev] : prev.map((r) => (r.id === recipe.id ? recipe : r)),
    );

    if (user) {
      await saveRecipeDoc(user.uid, recipe, isNew);
    }
  };

  const handleToggleFavorite = async (recipeId: string) => {
    const target = recipes.find((r) => r.id === recipeId);
    if (!target) return;
    const nextFav = !target.favorite;
    setRecipes((prev) =>
      prev.map((r) => (r.id === recipeId ? { ...r, favorite: nextFav } : r)),
    );
    if (user) {
      await toggleRecipeFavoriteDoc(user.uid, recipeId, nextFav);
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    const linkedSlots = allMealSlots.filter((s) => s.recipeId === recipeId);
    setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
    setAllMealSlots((prev) => prev.filter((s) => s.recipeId !== recipeId));
    if (activeRecipeId === recipeId) setActiveRecipeId(null);

    if (user) {
      await Promise.all(
        linkedSlots.map((s) => deleteMealSlotDoc(user.uid, s.id)),
      );
      await deleteRecipeDoc(user.uid, recipeId);
    }
  };

  const handleAssignRecipe = async (
    recipeId: string,
    dayIndex: number,
    mealType: MealType,
    servingsOverride?: number,
  ) => {
    const recipe = recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    const slotId = makeSlotDocId(weekKey, dayIndex, mealType);
    const existingSlot = allMealSlots.find((s) => s.id === slotId);
    const newSlot: MealSlot = {
      id: slotId,
      ownerId: user?.uid ?? 'local',
      weekKey,
      dayIndex,
      mealType,
      recipeId,
      servings: servingsOverride ?? recipe.baseServings,
    };

    setAllMealSlots((prev) =>
      existingSlot
        ? prev.map((s) => (s.id === slotId ? newSlot : s))
        : [...prev, newSlot],
    );

    if (user) {
      await upsertMealSlotDoc(user.uid, newSlot, Boolean(existingSlot));
    }
  };

  const handleMoveOrSwapSlot = async (
    sourceSlotId: string,
    targetDayIndex: number,
    targetMealType: MealType,
  ) => {
    const source = allMealSlots.find((s) => s.id === sourceSlotId);
    if (!source) return;
    if (source.dayIndex === targetDayIndex && source.mealType === targetMealType) {
      return;
    }

    const targetSlotId = makeSlotDocId(weekKey, targetDayIndex, targetMealType);
    const target = allMealSlots.find((s) => s.id === targetSlotId);
    const ownerId = user?.uid ?? 'local';

    const movedToTarget: MealSlot = {
      id: targetSlotId,
      ownerId,
      weekKey,
      dayIndex: targetDayIndex,
      mealType: targetMealType,
      recipeId: source.recipeId,
      servings: source.servings,
    };

    if (target) {
      // Swap smoothly
      const movedToSource: MealSlot = {
        id: sourceSlotId,
        ownerId,
        weekKey,
        dayIndex: source.dayIndex,
        mealType: source.mealType,
        recipeId: target.recipeId,
        servings: target.servings,
      };
      setAllMealSlots((prev) =>
        prev.map((s) => {
          if (s.id === sourceSlotId) return movedToSource;
          if (s.id === targetSlotId) return movedToTarget;
          return s;
        }),
      );
      if (user) {
        await Promise.all([
          upsertMealSlotDoc(user.uid, movedToSource, true),
          upsertMealSlotDoc(user.uid, movedToTarget, true),
        ]);
      }
    } else {
      setAllMealSlots((prev) => [
        ...prev.filter((s) => s.id !== sourceSlotId),
        movedToTarget,
      ]);
      if (user) {
        await upsertMealSlotDoc(user.uid, movedToTarget, false);
        await deleteMealSlotDoc(user.uid, sourceSlotId);
      }
    }
  };

  const handleUpdateSlotServings = async (slotId: string, servings: number) => {
    setAllMealSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, servings } : s)),
    );
    if (user) {
      await updateMealSlotServingsDoc(user.uid, slotId, servings);
    }
  };

  const handleRemoveSlot = async (slotId: string) => {
    setAllMealSlots((prev) => prev.filter((s) => s.id !== slotId));
    if (user) {
      await deleteMealSlotDoc(user.uid, slotId);
    }
  };

  const handleClearWeek = async () => {
    const toRemove = allMealSlots.filter((s) => s.weekKey === weekKey);
    setAllMealSlots((prev) => prev.filter((s) => s.weekKey !== weekKey));
    if (user) {
      await Promise.all(toRemove.map((s) => deleteMealSlotDoc(user.uid, s.id)));
    }
  };

  const handleToggleGroceryItem = async (item: CompiledGroceryItem) => {
    const nextChecked = !item.checked;
    if (item.isCustom && item.customId) {
      setAllCustomGrocery((prev) =>
        prev.map((c) =>
          c.id === item.customId ? { ...c, checked: nextChecked } : c,
        ),
      );
      if (user) {
        const target = allCustomGrocery.find((c) => c.id === item.customId);
        if (target) {
          await saveCustomGroceryDoc(
            user.uid,
            { ...target, checked: nextChecked },
            false,
          );
        }
      }
      return;
    }

    setAllCheckedMaps((prev) => ({
      ...prev,
      [weekKey]: {
        ...(prev[weekKey] ?? {}),
        [item.key]: nextChecked,
      },
    }));
    if (user) {
      await setGroceryCheckDoc(user.uid, weekKey, item.key, nextChecked);
    }
  };

  const handleAddCustomGrocery = async (input: {
    name: string;
    amount: number;
    unit: string;
    category: GroceryAisle;
  }) => {
    const newItem: CustomGroceryItem = {
      id: makeSlugId('item'),
      ownerId: user?.uid ?? 'local',
      weekKey,
      name: input.name,
      amount: input.amount,
      unit: input.unit,
      category: input.category,
      checked: false,
    };
    setAllCustomGrocery((prev) => [...prev, newItem]);
    if (user) {
      await saveCustomGroceryDoc(user.uid, newItem, true);
    }
  };

  const handleDeleteCustomGrocery = async (customId: string) => {
    setAllCustomGrocery((prev) => prev.filter((c) => c.id !== customId));
    if (user) {
      await deleteCustomGroceryDoc(user.uid, customId);
    }
  };

  const handleSignIn = async () => {
    try {
      setSyncMessage('');
      await signInWithGoogle();
    } catch {
      setSyncMessage('Sign-in was canceled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setRecipes(readStorage<Recipe[]>(LS_KEYS.recipes, SEED_RECIPES));
    setAllMealSlots(
      readStorage<MealSlot[]>(
        LS_KEYS.mealSlots,
        buildSeedMealSlots(weekKey, 'local'),
      ),
    );
    setAllCustomGrocery(
      readStorage<CustomGroceryItem[]>(
        LS_KEYS.customGrocery,
        buildSeedCustomGrocery(weekKey, 'local'),
      ),
    );
    setAllCheckedMaps(
      readStorage<Record<string, Record<string, boolean>>>(LS_KEYS.checkedMap, {}),
    );
    setSyncMessage('');
  };

  const handleImportStarterToCloud = async () => {
    if (!user) return;
    setSyncing(true);
    try {
      await importWorkspaceToCloud(
        user.uid,
        SEED_RECIPES,
        buildSeedMealSlots(weekKey, user.uid),
        buildSeedCustomGrocery(weekKey, user.uid),
      );
      await loadCloudData(user.uid, weekKey);
      setSyncMessage('Starter recipes saved to your cloud workspace.');
    } catch {
      setSyncMessage('Could not import starter recipes.');
    } finally {
      setSyncing(false);
    }
  };

  const navItems: { id: AppView; label: string }[] = [
    { id: 'planner', label: 'Planner' },
    { id: 'recipes', label: 'Recipes' },
    { id: 'grocery', label: 'Grocery List' },
  ];

  const syncControl = (
    <SyncPopover
      user={user}
      syncing={syncing}
      syncMessage={syncMessage}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
      onImportLocalToCloud={handleImportStarterToCloud}
      onRefreshCloud={async () => {
        if (user) await loadCloudData(user.uid, weekKey);
      }}
    />
  );

  return (
    <div className="min-h-screen bg-[#F6F7F6] text-[#141816] flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DFE4E0]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-line display wordmark */}
          <button
            type="button"
            onClick={() => setView('planner')}
            className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141816] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mise
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-3.5 sm:gap-8 h-full"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-full flex items-center text-[13px] sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#141816]'
                      : 'text-[#67726B] hover:text-[#141816]'
                  }`}
                >
                  {item.id === 'grocery' ? (
                    <>
                      <span className="hidden sm:inline">{item.label}</span>
                      <span className="sm:hidden">Grocery</span>
                    </>
                  ) : (
                    item.label
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#166534]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingRecipe(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium bg-[#166534] hover:bg-[#14532D] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span className="hidden sm:inline">New recipe</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {view === 'planner' && (
          <PlannerView
            weekKey={weekKey}
            recipes={recipes}
            mealSlots={weekMealSlots}
            groceryItemCount={groceryItemCount}
            onShiftWeek={(delta) => setWeekKey((wk) => shiftWeekKey(wk, delta))}
            onJumpToday={() => setWeekKey(getWeekKey())}
            onAssignRecipe={handleAssignRecipe}
            onMoveOrSwapSlot={handleMoveOrSwapSlot}
            onUpdateSlotServings={handleUpdateSlotServings}
            onRemoveSlot={handleRemoveSlot}
            onClearWeek={handleClearWeek}
            onOpenRecipe={handleOpenRecipe}
            onOpenGrocery={() => setView('grocery')}
            onToggleFavorite={handleToggleFavorite}
            syncButton={syncControl}
          />
        )}

        {view === 'recipes' && (
          <RecipesView
            recipes={recipes}
            onOpenRecipe={(r) => handleOpenRecipe(r)}
            onToggleFavorite={handleToggleFavorite}
            onCreateNew={() => {
              setEditingRecipe(null);
              setEditorOpen(true);
            }}
          />
        )}

        {view === 'grocery' && (
          <GroceryView
            weekKey={weekKey}
            groups={compiledGroceryGroups}
            mealCount={weekMealSlots.length}
            onToggleItem={handleToggleGroceryItem}
            onAddCustomItem={handleAddCustomGrocery}
            onDeleteCustomItem={handleDeleteCustomGrocery}
            onGoToPlanner={() => setView('planner')}
          />
        )}
      </main>

      <RecipeDetailDrawer
        recipe={activeRecipe}
        initialServings={activeRecipeServings}
        onClose={() => {
          setActiveRecipeId(null);
          setActiveRecipeServings(undefined);
        }}
        onToggleFavorite={handleToggleFavorite}
        onEdit={(r) => {
          setActiveRecipeId(null);
          setEditingRecipe(r);
          setEditorOpen(true);
        }}
        onDelete={handleDeleteRecipe}
        onSchedule={(recipeId, dayIndex, mealType, servings) => {
          void handleAssignRecipe(recipeId, dayIndex, mealType, servings);
        }}
      />

      <RecipeEditorModal
        isOpen={editorOpen}
        editingRecipe={editingRecipe}
        onClose={() => {
          setEditorOpen(false);
          setEditingRecipe(null);
        }}
        onSave={handleSaveRecipe}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MiseApp />
    </ErrorBoundary>
  );
}
