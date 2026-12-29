import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  COMMON_UNITS,
  GROCERY_AISLES,
  RECIPE_CATEGORIES,
  type GroceryAisle,
  type Ingredient,
  type Recipe,
  type RecipeCategory,
  type RecipeDraft,
} from '../types';
import { validateRecipeDraft } from '../utils/scaling';

interface RecipeEditorModalProps {
  isOpen: boolean;
  editingRecipe: Recipe | null;
  onClose: () => void;
  onSave: (draft: RecipeDraft, existingId?: string) => void;
}

const EMPTY_INGREDIENT: Ingredient = {
  name: '',
  amount: 1,
  unit: 'cup',
  category: 'Produce',
};

export function RecipeEditorModal({
  isOpen,
  editingRecipe,
  onClose,
  onSave,
}: RecipeEditorModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('Dinner');
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [cookMinutes, setCookMinutes] = useState(20);
  const [baseServings, setBaseServings] = useState(4);
  const [imageUrl, setImageUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [notes, setNotes] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { name: '', amount: 1, unit: 'cup', category: 'Produce' },
  ]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingRecipe) {
      setTitle(editingRecipe.title);
      setCategory(editingRecipe.category);
      setPrepMinutes(editingRecipe.prepMinutes);
      setCookMinutes(editingRecipe.cookMinutes);
      setBaseServings(editingRecipe.baseServings);
      setImageUrl(editingRecipe.imageUrl);
      setFavorite(editingRecipe.favorite);
      setNotes(editingRecipe.notes);
      setIngredients(
        editingRecipe.ingredients.length > 0
          ? editingRecipe.ingredients.map((i) => ({ ...i }))
          : [{ ...EMPTY_INGREDIENT }],
      );
      setSteps(editingRecipe.steps.length > 0 ? [...editingRecipe.steps] : ['']);
    } else {
      setTitle('');
      setCategory('Dinner');
      setPrepMinutes(15);
      setCookMinutes(20);
      setBaseServings(4);
      setImageUrl('');
      setFavorite(false);
      setNotes('');
      setIngredients([{ ...EMPTY_INGREDIENT }]);
      setSteps(['']);
    }
    setErrors({});
  }, [isOpen, editingRecipe]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateIngredient = (index: number, patch: Partial<Ingredient>) => {
    setIngredients((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const addIngredientRow = () => {
    setIngredients((prev) => [...prev, { ...EMPTY_INGREDIENT }]);
  };

  const removeIngredientRow = (index: number) => {
    setIngredients((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== index),
    );
  };

  const updateStep = (index: number, value: string) => {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
  };

  const addStepRow = () => {
    setSteps((prev) => [...prev, '']);
  };

  const removeStepRow = (index: number) => {
    setSteps((prev) => (prev.length <= 1 ? [''] : prev.filter((_, i) => i !== index)));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedIngredients = ingredients.map((ing) => ({
      name: ing.name.trim(),
      amount: Number(ing.amount),
      unit: ing.unit.trim(),
      category: ing.category,
    }));
    const cleanedSteps = steps.map((s) => s.trim()).filter(Boolean);

    const draft: RecipeDraft = {
      title: title.trim(),
      category,
      prepMinutes: Number(prepMinutes),
      cookMinutes: Number(cookMinutes),
      baseServings: Number(baseServings),
      imageUrl: imageUrl.trim(),
      favorite,
      notes: notes.trim(),
      ingredients: cleanedIngredients,
      steps: cleanedSteps,
    };

    const result = validateRecipeDraft(draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    onSave(draft, editingRecipe?.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141816]/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-editor-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-xl border border-[#DFE4E0] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFE4E0]">
          <h2
            id="recipe-editor-title"
            className="font-display text-xl font-semibold text-[#141816]"
          >
            {editingRecipe ? 'Edit recipe' : 'Add favorite recipe'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe form"
            className="w-8 h-8 rounded-lg hover:bg-[#EFF2EF] flex items-center justify-center text-[#4A544E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="recipe-title"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Recipe title
              </label>
              <input
                id="recipe-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g. Roasted Harvest Grain Bowl"
                maxLength={100}
                className="w-full h-10 px-3 text-sm bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
              {errors.title && (
                <p className="text-xs text-[#B91C1C] mt-1">{errors.title}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="recipe-category"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Category
              </label>
              <select
                id="recipe-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as RecipeCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              >
                {RECIPE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="recipe-servings"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Base servings
              </label>
              <input
                id="recipe-servings"
                type="number"
                min={1}
                max={24}
                value={baseServings}
                onChange={(e) => setBaseServings(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
              {errors.baseServings && (
                <p className="text-xs text-[#B91C1C] mt-1">{errors.baseServings}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="recipe-prep"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Prep (min)
              </label>
              <input
                id="recipe-prep"
                type="number"
                min={0}
                max={720}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
            </div>
            <div>
              <label
                htmlFor="recipe-cook"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Cook (min)
              </label>
              <input
                id="recipe-cook"
                type="number"
                min={0}
                max={720}
                value={cookMinutes}
                onChange={(e) => setCookMinutes(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <label
                htmlFor="recipe-image"
                className="block text-xs font-medium text-[#4A544E] mb-1"
              >
                Photo URL (optional)
              </label>
              <input
                id="recipe-image"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... or leave blank for minimalist cover"
                className="w-full h-9 px-3 text-sm bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-[#141816] pt-5 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={favorite}
                onChange={(e) => setFavorite(e.target.checked)}
                className="w-4 h-4 accent-[#166534] rounded"
              />
              Favorite
            </label>
          </div>

          {/* Ingredients editor */}
          <fieldset className="space-y-2.5 pt-2 border-t border-[#DFE4E0]">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold text-[#141816]">
                Ingredients
              </legend>
              <button
                type="button"
                onClick={addIngredientRow}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#166534] hover:text-[#14532D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add ingredient
              </button>
            </div>
            {errors.ingredients && (
              <p className="text-xs text-[#B91C1C]">{errors.ingredients}</p>
            )}
            <div className="space-y-2">
              {ingredients.map((ing, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={ing.amount}
                    aria-label={`Ingredient ${idx + 1} amount`}
                    onChange={(e) =>
                      updateIngredient(idx, { amount: Number(e.target.value) })
                    }
                    className="col-span-2 h-9 px-2 text-sm font-mono tabular-nums border border-[#DFE4E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
                  />
                  <select
                    value={ing.unit}
                    aria-label={`Ingredient ${idx + 1} unit`}
                    onChange={(e) => updateIngredient(idx, { unit: e.target.value })}
                    className="col-span-2 h-9 px-1.5 text-sm border border-[#DFE4E0] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
                  >
                    {COMMON_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                    {!COMMON_UNITS.includes(ing.unit as (typeof COMMON_UNITS)[number]) &&
                      ing.unit && <option value={ing.unit}>{ing.unit}</option>}
                  </select>
                  <input
                    type="text"
                    value={ing.name}
                    placeholder="Ingredient name"
                    aria-label={`Ingredient ${idx + 1} name`}
                    onChange={(e) => updateIngredient(idx, { name: e.target.value })}
                    className="col-span-4 h-9 px-2.5 text-sm border border-[#DFE4E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
                  />
                  <select
                    value={ing.category}
                    aria-label={`Ingredient ${idx + 1} aisle`}
                    onChange={(e) =>
                      updateIngredient(idx, {
                        category: e.target.value as GroceryAisle,
                      })
                    }
                    className="col-span-3 h-9 px-1.5 text-xs border border-[#DFE4E0] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
                  >
                    {GROCERY_AISLES.map((aisle) => (
                      <option key={aisle} value={aisle}>
                        {aisle}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeIngredientRow(idx)}
                    aria-label={`Remove ingredient ${idx + 1}`}
                    disabled={ingredients.length <= 1}
                    className="col-span-1 h-9 flex items-center justify-center rounded-lg text-[#67726B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/60 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </fieldset>

          {/* Steps editor */}
          <fieldset className="space-y-2.5 pt-2 border-t border-[#DFE4E0]">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold text-[#141816]">
                Preparation steps
              </legend>
              <button
                type="button"
                onClick={addStepRow}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#166534] hover:text-[#14532D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add step
              </button>
            </div>
            <div className="space-y-2">
              {steps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-xs text-[#67726B] pt-2.5 w-5 shrink-0 tabular-nums">
                    {idx + 1}.
                  </span>
                  <textarea
                    rows={2}
                    value={step}
                    aria-label={`Step ${idx + 1}`}
                    placeholder="Describe this step..."
                    onChange={(e) => updateStep(idx, e.target.value)}
                    className="flex-1 px-2.5 py-2 text-sm border border-[#DFE4E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#166534]/30 resize-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeStepRow(idx)}
                    aria-label={`Remove step ${idx + 1}`}
                    className="h-9 w-8 flex items-center justify-center rounded-lg text-[#67726B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/60 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="recipe-notes"
              className="block text-xs font-medium text-[#4A544E] mb-1"
            >
              Notes (optional)
            </label>
            <textarea
              id="recipe-notes"
              rows={2}
              value={notes}
              maxLength={600}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Storage tips, substitutions, or reheating guidance..."
              className="w-full px-3 py-2 text-sm border border-[#DFE4E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#166534]/30 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DFE4E0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-[#4A544E] hover:bg-[#EFF2EF] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-lg bg-[#166534] hover:bg-[#14532D] text-white transition-colors cursor-pointer"
            >
              {editingRecipe ? 'Save changes' : 'Save recipe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
