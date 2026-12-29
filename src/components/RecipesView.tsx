import { useMemo, useState } from 'react';
import { CalendarPlus, Heart, Plus, Search } from 'lucide-react';
import { RECIPE_CATEGORIES, type Recipe, type RecipeCategory } from '../types';
import { RecipeVisual } from './RecipeVisual';

interface RecipesViewProps {
  recipes: Recipe[];
  onOpenRecipe: (recipe: Recipe) => void;
  onToggleFavorite: (recipeId: string) => void;
  onCreateNew: () => void;
}

type CategoryFilter = 'All' | 'Favorites' | RecipeCategory;
type SortKey = 'title' | 'time' | 'favorites';

export function RecipesView({
  recipes,
  onOpenRecipe,
  onToggleFavorite,
  onCreateNew,
}: RecipesViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [sortBy, setSortBy] = useState<SortKey>('favorites');

  const filterTabs: CategoryFilter[] = [
    'All',
    'Favorites',
    ...RECIPE_CATEGORIES,
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recipes.filter((r) => {
      if (filter === 'Favorites' && !r.favorite) return false;
      if (filter !== 'All' && filter !== 'Favorites' && r.category !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'time') {
        return a.prepMinutes + a.cookMinutes - (b.prepMinutes + b.cookMinutes);
      }
      if (sortBy === 'favorites') {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      }
      return a.title.localeCompare(b.title);
    });
  }, [recipes, query, filter, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#DFE4E0]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#141816] tracking-tight">
            Recipe library
          </h1>
          <p className="text-sm text-[#67726B] mt-1 tabular-nums">
            {recipes.length} saved {recipes.length === 1 ? 'recipe' : 'recipes'} · Click any dish to scale ingredients and schedule it
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#67726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recipes or ingredients"
              aria-label="Search recipe library"
              className="h-10 w-64 pl-9 pr-3 text-sm bg-white border border-[#DFE4E0] rounded-lg text-[#141816] placeholder:text-[#67726B] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
            />
          </div>

          <label htmlFor="recipe-sort" className="sr-only">
            Sort recipes
          </label>
          <select
            id="recipe-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-10 px-3 text-sm bg-white border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          >
            <option value="favorites">Favorites first</option>
            <option value="title">Alphabetical</option>
            <option value="time">Quickest first</option>
          </select>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        className="flex items-center gap-1 p-1 bg-[#EFF2EF] rounded-lg w-fit max-w-full overflow-x-auto"
        role="tablist"
        aria-label="Filter recipes by category"
      >
        {filterTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={filter === tab}
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filter === tab
                ? 'bg-white text-[#141816] shadow-xs'
                : 'text-[#4A544E] hover:text-[#141816]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Recipe Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DFE4E0] rounded-xl py-16 px-6 text-center">
          <h2 className="font-display text-xl font-semibold text-[#141816] mb-2">
            No recipes found
          </h2>
          <p className="text-sm text-[#67726B] mb-5">
            {recipes.length === 0
              ? 'Add your first favorite recipe to start scaling and meal planning.'
              : 'Try adjusting your search or category filter.'}
          </p>
          {recipes.length === 0 ? (
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#166534] text-white rounded-lg hover:bg-[#14532D] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add first recipe
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('All');
              }}
              className="px-4 py-2 text-sm font-medium bg-[#EFF2EF] text-[#141816] rounded-lg hover:bg-[#DFE4E0] transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((recipe) => {
            const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;
            return (
              <article
                key={recipe.id}
                className="group bg-white border border-[#DFE4E0] rounded-xl overflow-hidden flex flex-col hover:border-[#C2CBC5] transition-colors"
              >
                <div className="relative aspect-[4/3] bg-[#EFF2EF] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(recipe)}
                    aria-label={`Open ${recipe.title}`}
                    className="w-full h-full block cursor-pointer"
                  >
                    <RecipeVisual
                      src={recipe.imageUrl}
                      alt={recipe.title}
                      category={recipe.category}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(recipe.id)}
                    aria-label={
                      recipe.favorite
                        ? `Remove ${recipe.title} from favorites`
                        : `Add ${recipe.title} to favorites`
                    }
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 hover:bg-white shadow-xs flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        recipe.favorite
                          ? 'fill-[#B91C1C] text-[#B91C1C]'
                          : 'text-[#4A544E]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#67726B] flex items-center gap-1.5 tabular-nums mb-1">
                      <span>{recipe.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{totalMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>{recipe.baseServings} srv</span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#141816] leading-snug">
                      <button
                        type="button"
                        onClick={() => onOpenRecipe(recipe)}
                        className="text-left hover:text-[#166534] transition-colors cursor-pointer"
                      >
                        {recipe.title}
                      </button>
                    </h2>
                  </div>

                  <div className="pt-2.5 border-t border-[#EFF2EF] flex items-center justify-between text-xs">
                    <span className="text-[#67726B] tabular-nums">
                      {recipe.ingredients.length} ingredients
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe)}
                      className="inline-flex items-center gap-1 font-medium text-[#166534] hover:text-[#14532D] cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Scale & plan
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
