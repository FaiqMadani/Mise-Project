import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileGroceryList,
  formatAmountWithUnit,
  formatQuantity,
  formatWeekRangeLabel,
  getWeekDays,
  getWeekKey,
  normalizeUnit,
  scaleAmount,
  shiftWeekKey,
  validateRecipeDraft,
} from './scaling';
import type { CustomGroceryItem, MealSlot, Recipe } from '../types';

const sampleRecipes: Recipe[] = [
  {
    id: 'chicken-bowl',
    ownerId: 'local',
    title: 'Lemon Herb Chicken Bowls',
    category: 'Lunch',
    prepMinutes: 15,
    cookMinutes: 20,
    baseServings: 4,
    imageUrl: '',
    favorite: true,
    notes: '',
    ingredients: [
      { name: 'Olive oil', amount: 2, unit: 'tbsp', category: 'Spices & Condiments' },
      { name: 'Garlic', amount: 3, unit: 'clove', category: 'Produce' },
      { name: 'Chicken breast', amount: 16, unit: 'oz', category: 'Meat & Seafood' },
      { name: 'Quinoa', amount: 1.5, unit: 'cup', category: 'Pantry & Grains' },
    ],
    steps: ['Cook quinoa', 'Grill chicken'],
  },
  {
    id: 'tuscan-pasta',
    ownerId: 'local',
    title: 'Garlic Tuscan Pasta',
    category: 'Dinner',
    prepMinutes: 10,
    cookMinutes: 20,
    baseServings: 4,
    imageUrl: '',
    favorite: false,
    notes: '',
    ingredients: [
      { name: 'olive oil', amount: 1, unit: 'tablespoon', category: 'Spices & Condiments' },
      { name: 'garlic', amount: 2, unit: 'cloves', category: 'Produce' },
      { name: 'Chicken breast', amount: 0.5, unit: 'lb', category: 'Meat & Seafood' },
      { name: 'Baby spinach', amount: 5, unit: 'oz', category: 'Produce' },
    ],
    steps: ['Boil pasta', 'Simmer sauce'],
  },
];

test('scaleAmount scales linearly up and down', () => {
  assert.equal(scaleAmount(2, 4, 2), 1);
  assert.equal(scaleAmount(1.5, 4, 6), 2.25);
  assert.equal(scaleAmount(3, 2, 1), 1.5);
  assert.equal(scaleAmount(4, 0, 2), 4);
});

test('formatQuantity renders clean unicode culinary fractions', () => {
  assert.equal(formatQuantity(0.5), '½');
  assert.equal(formatQuantity(1.25), '1¼');
  assert.equal(formatQuantity(2.75), '2¾');
  assert.equal(formatQuantity(1 / 3), '⅓');
  assert.equal(formatQuantity(2 / 3), '⅔');
  assert.equal(formatQuantity(3), '3');
  assert.equal(formatQuantity(0.03), '< ⅛');
});

test('normalizeUnit maps plurals and abbreviations to canonical form', () => {
  assert.equal(normalizeUnit('Tablespoons'), 'tbsp');
  assert.equal(normalizeUnit('cloves'), 'clove');
  assert.equal(normalizeUnit('lbs.'), 'lb');
  assert.equal(normalizeUnit('Cups'), 'cup');
});

test('formatAmountWithUnit handles pluralization cleanly', () => {
  assert.equal(formatAmountWithUnit(1, 'clove'), '1 clove');
  assert.equal(formatAmountWithUnit(5, 'clove'), '5 cloves');
  assert.equal(formatAmountWithUnit(1.5, 'cup'), '1½ cups');
  assert.equal(formatAmountWithUnit(2, 'tbsp'), '2 tbsp');
});

test('compileGroceryList scales, merges compatible units across recipes, and attributes sources', () => {
  const slots: MealSlot[] = [
    {
      id: 's1',
      ownerId: 'local',
      weekKey: '2026-12-21',
      dayIndex: 0,
      mealType: 'lunch',
      recipeId: 'chicken-bowl',
      servings: 2, // 0.5x scale
    },
    {
      id: 's2',
      ownerId: 'local',
      weekKey: '2026-12-21',
      dayIndex: 1,
      mealType: 'dinner',
      recipeId: 'tuscan-pasta',
      servings: 8, // 2x scale
    },
  ];

  const custom: CustomGroceryItem[] = [
    {
      id: 'c1',
      ownerId: 'local',
      weekKey: '2026-12-21',
      name: 'Oat milk',
      amount: 1,
      unit: 'l',
      category: 'Dairy & Eggs',
      checked: true,
    },
  ];

  const groups = compileGroceryList(slots, sampleRecipes, custom, {
    'garlic__clove': true,
  });

  // Check Meat & Seafood: chicken breast 8 oz + 1 lb = 1.5 lb
  const meat = groups.find((g) => g.category === 'Meat & Seafood');
  assert.ok(meat);
  assert.equal(meat.items[0].name, 'Chicken breast');
  assert.equal(meat.items[0].displayAmount, '1½ lb');
  assert.equal(meat.items[0].sources.length, 2);

  // Check Produce: garlic 1.5 + 4 = 5.5 cloves (checked!), spinach 10 oz
  const produce = groups.find((g) => g.category === 'Produce');
  assert.ok(produce);
  const garlic = produce.items.find((i) => i.name.toLowerCase() === 'garlic');
  assert.ok(garlic);
  assert.equal(garlic.displayAmount, '5½ cloves');
  assert.equal(garlic.checked, true);

  // Check Spices & Condiments: olive oil 1 tbsp + 2 tbsp = 3 tbsp
  const spices = groups.find((g) => g.category === 'Spices & Condiments');
  assert.ok(spices);
  assert.equal(spices.items[0].displayAmount, '3 tbsp');

  // Check custom item included under Dairy & Eggs
  const dairy = groups.find((g) => g.category === 'Dairy & Eggs');
  assert.ok(dairy);
  assert.equal(dairy.items[0].name, 'Oat milk');
  assert.equal(dairy.items[0].isCustom, true);
  assert.equal(dairy.items[0].checked, true);

  // Check Pantry & Grains: quinoa 0.75 cup stays in cups (not 12 tbsp)
  const pantry = groups.find((g) => g.category === 'Pantry & Grains');
  assert.ok(pantry);
  assert.equal(pantry.items[0].displayAmount, '¾ cup');
});

test('week key math starts on Monday and shifts cleanly', () => {
  // Dec 26, 2026 is a Saturday -> Monday of that week is Dec 21, 2026
  const wk = getWeekKey(new Date(2026, 11, 26));
  assert.equal(wk, '2026-12-21');
  assert.equal(shiftWeekKey(wk, 1), '2026-12-28');
  assert.equal(shiftWeekKey(wk, -1), '2026-12-14');
  assert.equal(formatWeekRangeLabel(wk), 'Dec 21 – 27');
  assert.equal(formatWeekRangeLabel('2026-12-28'), 'Dec 28 – Jan 3');
  const days = getWeekDays(wk, new Date(2026, 11, 26));
  assert.equal(days.length, 7);
  assert.equal(days[0].shortDay, 'Mon');
  assert.equal(days[5].isToday, true);
});

test('validateRecipeDraft catches missing title, invalid servings, and empty ingredients', () => {
  const invalid = validateRecipeDraft({
    title: '   ',
    category: 'Dinner',
    prepMinutes: 10,
    cookMinutes: 20,
    baseServings: 0,
    imageUrl: '',
    favorite: false,
    notes: '',
    ingredients: [],
    steps: [],
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.baseServings);
  assert.ok(invalid.errors.ingredients);

  const valid = validateRecipeDraft({
    title: 'Roasted Asparagus',
    category: 'Dinner',
    prepMinutes: 5,
    cookMinutes: 15,
    baseServings: 4,
    imageUrl: '',
    favorite: true,
    notes: 'Serve with lemon zest.',
    ingredients: [{ name: 'Asparagus', amount: 1, unit: 'bunch', category: 'Produce' }],
    steps: ['Roast at 425F for 15 minutes.'],
  });
  assert.equal(valid.valid, true);
});
