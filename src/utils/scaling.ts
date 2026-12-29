import {
  FIELD_LIMITS,
  GROCERY_AISLES,
  type CompiledGroceryGroup,
  type CompiledGroceryItem,
  type CustomGroceryItem,
  type GroceryAisle,
  type GrocerySourceRef,
  type MealSlot,
  type Recipe,
  type RecipeDraft,
} from '../types';

const UNICODE_FRACTIONS: Array<{ value: number; glyph: string }> = [
  { value: 0.125, glyph: '⅛' },
  { value: 0.25, glyph: '¼' },
  { value: 1 / 3, glyph: '⅓' },
  { value: 0.375, glyph: '⅜' },
  { value: 0.5, glyph: '½' },
  { value: 0.625, glyph: '⅝' },
  { value: 2 / 3, glyph: '⅔' },
  { value: 0.75, glyph: '¾' },
  { value: 0.875, glyph: '⅞' },
];

const UNIT_ALIASES: Record<string, string> = {
  tsp: 'tsp',
  'tsp.': 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  tbsp: 'tbsp',
  'tbsp.': 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  cup: 'cup',
  cups: 'cup',
  oz: 'oz',
  'oz.': 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lb',
  lbs: 'lb',
  'lb.': 'lb',
  pound: 'lb',
  pounds: 'lb',
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  ml: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  l: 'l',
  liter: 'l',
  liters: 'l',
  clove: 'clove',
  cloves: 'clove',
  can: 'can',
  cans: 'can',
  bunch: 'bunch',
  bunches: 'bunch',
  slice: 'slice',
  slices: 'slice',
  pinch: 'pinch',
  pinches: 'pinch',
  piece: 'piece',
  pieces: 'piece',
  fillet: 'fillet',
  fillets: 'fillet',
  egg: 'egg',
  eggs: 'egg',
  medium: 'medium',
  large: 'large',
  small: 'small',
  wrap: 'wrap',
  wraps: 'wrap',
};

const COUNT_PLURAL_UNITS = new Set([
  'cup',
  'clove',
  'can',
  'bunch',
  'slice',
  'pinch',
  'piece',
  'fillet',
  'egg',
  'wrap',
]);

// Compatible unit conversion families -> base unit factor
interface UnitSpec {
  family: 'us_vol' | 'metric_vol' | 'us_weight' | 'metric_weight';
  toBase: number;
}

const UNIT_CONVERSIONS: Record<string, UnitSpec> = {
  tsp: { family: 'us_vol', toBase: 1 },
  tbsp: { family: 'us_vol', toBase: 3 },
  cup: { family: 'us_vol', toBase: 48 },
  ml: { family: 'metric_vol', toBase: 1 },
  l: { family: 'metric_vol', toBase: 1000 },
  oz: { family: 'us_weight', toBase: 1 },
  lb: { family: 'us_weight', toBase: 16 },
  g: { family: 'metric_weight', toBase: 1 },
  kg: { family: 'metric_weight', toBase: 1000 },
};

export function normalizeUnit(unit: string): string {
  const cleaned = unit.trim().toLowerCase().replace(/\.+$/, '');
  if (!cleaned) return '';
  return UNIT_ALIASES[cleaned] ?? cleaned;
}

export function scaleAmount(
  amount: number,
  baseServings: number,
  targetServings: number,
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (!Number.isFinite(baseServings) || baseServings <= 0) return amount;
  if (!Number.isFinite(targetServings) || targetServings <= 0) return 0;
  return (amount * targetServings) / baseServings;
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value < 0.0625) return '< ⅛';

  const whole = Math.floor(value);
  const remainder = value - whole;

  if (remainder < 0.06) {
    return `${whole}`;
  }
  if (remainder > 0.94) {
    return `${whole + 1}`;
  }

  let bestGlyph = '';
  let bestDiff = Infinity;
  for (const frac of UNICODE_FRACTIONS) {
    const diff = Math.abs(remainder - frac.value);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestGlyph = frac.glyph;
    }
  }

  if (bestDiff <= 0.065 && bestGlyph) {
    return whole > 0 ? `${whole}${bestGlyph}` : bestGlyph;
  }

  // Metric or awkward decimal fallback: crisp up to 1 decimal place
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function formatUnitLabel(amount: number, rawUnit: string): string {
  const unit = normalizeUnit(rawUnit);
  if (!unit) return '';
  if (COUNT_PLURAL_UNITS.has(unit) && amount > 1.01) {
    if (unit === 'pinch' || unit === 'bunch') return `${unit}es`;
    return `${unit}s`;
  }
  return unit;
}

export function formatAmountWithUnit(amount: number, unit: string): string {
  const qty = formatQuantity(amount);
  const unitLabel = formatUnitLabel(amount, unit);
  return unitLabel ? `${qty} ${unitLabel}` : qty;
}

export function pickDisplayUnitForBase(
  family: UnitSpec['family'],
  baseValue: number,
  preferCups = false,
): { amount: number; unit: string } {
  if (family === 'us_vol') {
    if (baseValue >= 48 || (preferCups && baseValue >= 12)) {
      return { amount: baseValue / 48, unit: 'cup' };
    }
    if (baseValue >= 3) return { amount: baseValue / 3, unit: 'tbsp' };
    return { amount: baseValue, unit: 'tsp' };
  }
  if (family === 'metric_vol') {
    if (baseValue >= 1000) return { amount: baseValue / 1000, unit: 'l' };
    return { amount: baseValue, unit: 'ml' };
  }
  if (family === 'us_weight') {
    if (baseValue >= 16) return { amount: baseValue / 16, unit: 'lb' };
    return { amount: baseValue, unit: 'oz' };
  }
  if (baseValue >= 1000) return { amount: baseValue / 1000, unit: 'kg' };
  return { amount: baseValue, unit: 'g' };
}

export function normalizeIngredientName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function makeGroceryKey(name: string, unitGroupKey: string): string {
  const slugName = normalizeIngredientName(name).replace(/[^a-z0-9]+/g, '-');
  const slugUnit = unitGroupKey.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${slugName}__${slugUnit || 'unit'}`;
}

export function getUnitGroupKey(unit: string): string {
  const normalized = normalizeUnit(unit);
  const spec = UNIT_CONVERSIONS[normalized];
  if (spec) return `fam-${spec.family}`;
  return normalized || 'each';
}

export function toMetricOrCanonicalDisplay(
  name: string,
  unit: string,
  rawEntries: Array<{ amount: number; unit: string }>,
): { amount: number; unit: string } {
  const normalized = normalizeUnit(unit);
  const spec = UNIT_CONVERSIONS[normalized];
  if (!spec) {
    const sum = rawEntries.reduce((acc, entry) => acc + entry.amount, 0);
    return { amount: sum, unit: normalized };
  }

  const distinctUnits = new Set(rawEntries.map((e) => normalizeUnit(e.unit)));
  if (distinctUnits.size === 1) {
    const onlyUnit = normalizeUnit(rawEntries[0].unit);
    const sum = rawEntries.reduce((acc, entry) => acc + entry.amount, 0);
    // Still promote large weight totals like 16 oz -> 1 lb or 1000 g -> 1 kg
    if (spec.family === 'us_weight' && onlyUnit === 'oz' && sum >= 16) {
      return { amount: sum / 16, unit: 'lb' };
    }
    if (spec.family === 'metric_weight' && onlyUnit === 'g' && sum >= 1000) {
      return { amount: sum / 1000, unit: 'kg' };
    }
    if (spec.family === 'metric_vol' && onlyUnit === 'ml' && sum >= 1000) {
      return { amount: sum / 1000, unit: 'l' };
    }
    return { amount: sum, unit: onlyUnit };
  }

  let baseTotal = 0;
  for (const entry of rawEntries) {
    const entryUnit = normalizeUnit(entry.unit);
    const entrySpec = UNIT_CONVERSIONS[entryUnit];
    if (entrySpec && entrySpec.family === spec.family) {
      baseTotal += entry.amount * entrySpec.toBase;
    } else {
      baseTotal += entry.amount * spec.toBase;
    }
  }
  void name;
  return pickDisplayUnitForBase(spec.family, baseTotal, distinctUnits.has('cup'));
}

export function compileGroceryList(
  mealSlots: MealSlot[],
  recipes: Recipe[],
  customItems: CustomGroceryItem[],
  checkedMap: Record<string, boolean>,
): CompiledGroceryGroup[] {
  const recipeById = new Map<string, Recipe>();
  for (const r of recipes) recipeById.set(r.id, r);

  interface Accumulator {
    key: string;
    name: string;
    unit: string;
    category: GroceryAisle;
    entries: Array<{ amount: number; unit: string }>;
    sources: GrocerySourceRef[];
  }

  const map = new Map<string, Accumulator>();

  for (const slot of mealSlots) {
    const recipe = recipeById.get(slot.recipeId);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      const scaled = scaleAmount(ing.amount, recipe.baseServings, slot.servings);
      if (scaled <= 0) continue;

      const normalizedName = normalizeIngredientName(ing.name);
      const unitGroup = getUnitGroupKey(ing.unit);
      const key = makeGroceryKey(normalizedName, unitGroup);

      const sourceRef: GrocerySourceRef = {
        recipeId: recipe.id,
        recipeTitle: recipe.title,
        amountDisplay: formatAmountWithUnit(scaled, ing.unit),
      };

      const existing = map.get(key);
      if (existing) {
        existing.entries.push({ amount: scaled, unit: ing.unit });
        // Merge duplicate recipe references neatly if same recipe scheduled multiple times
        const sameSource = existing.sources.find((s) => s.recipeId === recipe.id);
        if (sameSource) {
          sameSource.amountDisplay = `${sameSource.amountDisplay} + ${sourceRef.amountDisplay}`;
        } else {
          existing.sources.push(sourceRef);
        }
      } else {
        map.set(key, {
          key,
          name: ing.name.trim(),
          unit: normalizeUnit(ing.unit),
          category: ing.category,
          entries: [{ amount: scaled, unit: ing.unit }],
          sources: [sourceRef],
        });
      }
    }
  }

  const grouped = new Map<GroceryAisle, CompiledGroceryItem[]>();
  for (const aisle of GROCERY_AISLES) grouped.set(aisle, []);

  for (const acc of map.values()) {
    const combined = toMetricOrCanonicalDisplay(acc.name, acc.unit, acc.entries);
    const list = grouped.get(acc.category) ?? [];
    list.push({
      key: acc.key,
      name: acc.name,
      amount: combined.amount,
      unit: combined.unit,
      displayAmount: formatAmountWithUnit(combined.amount, combined.unit),
      category: acc.category,
      checked: Boolean(checkedMap[acc.key]),
      isCustom: false,
      sources: acc.sources,
    });
    grouped.set(acc.category, list);
  }

  for (const custom of customItems) {
    const list = grouped.get(custom.category) ?? [];
    list.push({
      key: `custom__${custom.id}`,
      name: custom.name,
      amount: custom.amount,
      unit: custom.unit,
      displayAmount: formatAmountWithUnit(custom.amount, custom.unit),
      category: custom.category,
      checked: custom.checked,
      isCustom: true,
      customId: custom.id,
      sources: [],
    });
    grouped.set(custom.category, list);
  }

  const result: CompiledGroceryGroup[] = [];
  for (const aisle of GROCERY_AISLES) {
    const items = (grouped.get(aisle) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    if (items.length > 0) {
      result.push({ category: aisle, items });
    }
  }

  return result;
}

export function formatGroceryListMarkdown(
  weekLabel: string,
  groups: CompiledGroceryGroup[],
): string {
  const lines: string[] = [`Grocery List (${weekLabel})`, ''];
  for (const group of groups) {
    lines.push(group.category);
    for (const item of group.items) {
      const box = item.checked ? '[x]' : '[ ]';
      lines.push(`${box} ${item.displayAmount} ${item.name}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

// ---------- Week Date Helpers (Monday start, UTC-safe) ----------

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getWeekKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return toIsoDate(d);
}

export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const d = parseIsoDateLocal(weekKey);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return toIsoDate(d);
}

export interface WeekDayInfo {
  dayIndex: number;
  isoDate: string;
  shortDay: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getWeekDays(weekKey: string, today: Date = new Date()): WeekDayInfo[] {
  const start = parseIsoDateLocal(weekKey);
  const todayIso = toIsoDate(today);
  return SHORT_DAYS.map((shortDay, index) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const isoDate = toIsoDate(d);
    return {
      dayIndex: index,
      isoDate,
      shortDay,
      dayNumber: d.getDate(),
      monthShort: SHORT_MONTHS[d.getMonth()],
      isToday: isoDate === todayIso,
    };
  });
}

export function formatWeekRangeLabel(weekKey: string): string {
  const days = getWeekDays(weekKey);
  const first = days[0];
  const last = days[6];
  if (first.monthShort === last.monthShort) {
    return `${first.monthShort} ${first.dayNumber} – ${last.dayNumber}`;
  }
  return `${first.monthShort} ${first.dayNumber} – ${last.monthShort} ${last.dayNumber}`;
}

export function makeSlotDocId(
  weekKey: string,
  dayIndex: number,
  mealType: string,
): string {
  return `${weekKey}_d${dayIndex}_${mealType}`;
}

export function makeGroceryCheckDocId(weekKey: string, itemKey: string): string {
  const safeKey = itemKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
  return `${weekKey}_${safeKey}`;
}

// ---------- Validation (Mirrors firebase-blueprint.json Verbatim) ----------

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateRecipeDraft(draft: RecipeDraft): ValidationResult {
  const errors: Record<string, string> = {};
  const title = draft.title.trim();

  if (!title) {
    errors.title = 'Enter a recipe title.';
  } else if (title.length > FIELD_LIMITS.TITLE_MAX) {
    errors.title = `Title must be ${FIELD_LIMITS.TITLE_MAX} characters or fewer.`;
  }

  if (
    !Number.isFinite(draft.baseServings) ||
    draft.baseServings < FIELD_LIMITS.MIN_SERVINGS ||
    draft.baseServings > FIELD_LIMITS.MAX_SERVINGS
  ) {
    errors.baseServings = `Servings must be between ${FIELD_LIMITS.MIN_SERVINGS} and ${FIELD_LIMITS.MAX_SERVINGS}.`;
  }

  if (
    !Number.isFinite(draft.prepMinutes) ||
    draft.prepMinutes < 0 ||
    draft.prepMinutes > FIELD_LIMITS.MAX_MINUTES
  ) {
    errors.prepMinutes = `Prep time must be 0–${FIELD_LIMITS.MAX_MINUTES} minutes.`;
  }

  if (
    !Number.isFinite(draft.cookMinutes) ||
    draft.cookMinutes < 0 ||
    draft.cookMinutes > FIELD_LIMITS.MAX_MINUTES
  ) {
    errors.cookMinutes = `Cook time must be 0–${FIELD_LIMITS.MAX_MINUTES} minutes.`;
  }

  if (draft.notes.length > FIELD_LIMITS.NOTES_MAX) {
    errors.notes = `Notes must be ${FIELD_LIMITS.NOTES_MAX} characters or fewer.`;
  }

  if (draft.imageUrl.length > FIELD_LIMITS.IMAGE_URL_MAX) {
    errors.imageUrl = `Image URL must be ${FIELD_LIMITS.IMAGE_URL_MAX} characters or fewer.`;
  }

  if (draft.ingredients.length === 0) {
    errors.ingredients = 'Add at least one ingredient.';
  } else if (draft.ingredients.length > FIELD_LIMITS.INGREDIENTS_MAX) {
    errors.ingredients = `Maximum of ${FIELD_LIMITS.INGREDIENTS_MAX} ingredients allowed.`;
  } else {
    for (let i = 0; i < draft.ingredients.length; i++) {
      const ing = draft.ingredients[i];
      if (!ing.name.trim()) {
        errors.ingredients = `Ingredient ${i + 1} needs a name.`;
        break;
      }
      if (ing.name.trim().length > FIELD_LIMITS.INGREDIENT_NAME_MAX) {
        errors.ingredients = `Ingredient ${i + 1} name is too long.`;
        break;
      }
      if (!Number.isFinite(ing.amount) || ing.amount <= 0 || ing.amount > 10000) {
        errors.ingredients = `Ingredient ${i + 1} needs a positive amount.`;
        break;
      }
      if (ing.unit.length > FIELD_LIMITS.UNIT_MAX) {
        errors.ingredients = `Ingredient ${i + 1} unit is too long.`;
        break;
      }
    }
  }

  if (draft.steps.length > FIELD_LIMITS.STEPS_MAX) {
    errors.steps = `Maximum of ${FIELD_LIMITS.STEPS_MAX} steps allowed.`;
  } else {
    for (let i = 0; i < draft.steps.length; i++) {
      if (draft.steps[i].length > FIELD_LIMITS.STEP_MAX) {
        errors.steps = `Step ${i + 1} must be ${FIELD_LIMITS.STEP_MAX} characters or fewer.`;
        break;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
