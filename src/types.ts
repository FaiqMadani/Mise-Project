export type RecipeCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export type MealType = 'breakfast' | 'lunch' | 'dinner';

export type GroceryAisle =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Pantry & Grains'
  | 'Spices & Condiments'
  | 'Bakery';

export const GROCERY_AISLES: GroceryAisle[] = [
  'Produce',
  'Meat & Seafood',
  'Dairy & Eggs',
  'Pantry & Grains',
  'Spices & Condiments',
  'Bakery',
];

export const RECIPE_CATEGORIES: RecipeCategory[] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
];

export const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
];

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const COMMON_UNITS = [
  'cup',
  'tbsp',
  'tsp',
  'oz',
  'lb',
  'g',
  'kg',
  'ml',
  'l',
  'clove',
  'piece',
  'can',
  'bunch',
  'slice',
  'pinch',
] as const;

export interface Ingredient {
  name: string;
  amount: number;
  unit: string;
  category: GroceryAisle;
}

export interface Recipe {
  id: string;
  ownerId: string;
  title: string;
  category: RecipeCategory;
  prepMinutes: number;
  cookMinutes: number;
  baseServings: number;
  imageUrl: string;
  favorite: boolean;
  notes: string;
  ingredients: Ingredient[];
  steps: string[];
  createdAt?: number;
  updatedAt?: number;
}

export interface MealSlot {
  id: string;
  ownerId: string;
  weekKey: string; // YYYY-MM-DD (Monday of the week)
  dayIndex: number; // 0 = Mon .. 6 = Sun
  mealType: MealType;
  recipeId: string;
  servings: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface CustomGroceryItem {
  id: string;
  ownerId: string;
  weekKey: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryAisle;
  checked: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface GrocerySourceRef {
  recipeId: string;
  recipeTitle: string;
  amountDisplay: string;
}

export interface CompiledGroceryItem {
  key: string;
  name: string;
  amount: number;
  unit: string;
  displayAmount: string;
  category: GroceryAisle;
  checked: boolean;
  isCustom: boolean;
  customId?: string;
  sources: GrocerySourceRef[];
}

export interface CompiledGroceryGroup {
  category: GroceryAisle;
  items: CompiledGroceryItem[];
}

export type AppView = 'planner' | 'recipes' | 'grocery';

export interface RecipeDraft {
  title: string;
  category: RecipeCategory;
  prepMinutes: number;
  cookMinutes: number;
  baseServings: number;
  imageUrl: string;
  favorite: boolean;
  notes: string;
  ingredients: Ingredient[];
  steps: string[];
}

export const FIELD_LIMITS = {
  TITLE_MAX: 100,
  NOTES_MAX: 600,
  IMAGE_URL_MAX: 500,
  INGREDIENT_NAME_MAX: 80,
  UNIT_MAX: 24,
  STEP_MAX: 500,
  INGREDIENTS_MAX: 40,
  STEPS_MAX: 20,
  MIN_SERVINGS: 1,
  MAX_SERVINGS: 24,
  MAX_MINUTES: 720,
} as const;
