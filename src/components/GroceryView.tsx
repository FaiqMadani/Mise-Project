import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  COMMON_UNITS,
  GROCERY_AISLES,
  type CompiledGroceryGroup,
  type CompiledGroceryItem,
  type GroceryAisle,
} from '../types';
import {
  formatGroceryListMarkdown,
  formatWeekRangeLabel,
} from '../utils/scaling';

interface GroceryViewProps {
  weekKey: string;
  groups: CompiledGroceryGroup[];
  mealCount: number;
  onToggleItem: (item: CompiledGroceryItem) => void;
  onAddCustomItem: (item: {
    name: string;
    amount: number;
    unit: string;
    category: GroceryAisle;
  }) => void;
  onDeleteCustomItem: (customId: string) => void;
  onGoToPlanner: () => void;
}

export function GroceryView({
  weekKey,
  groups,
  mealCount,
  onToggleItem,
  onAddCustomItem,
  onDeleteCustomItem,
  onGoToPlanner,
}: GroceryViewProps) {
  const [hideChecked, setHideChecked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('1');
  const [customUnit, setCustomUnit] = useState('piece');
  const [customAisle, setCustomAisle] = useState<GroceryAisle>('Produce');
  const [formError, setFormError] = useState('');

  const weekLabel = formatWeekRangeLabel(weekKey);

  const stats = useMemo(() => {
    let total = 0;
    let checked = 0;
    const recipeIds = new Set<string>();
    for (const g of groups) {
      for (const item of g.items) {
        total += 1;
        if (item.checked) checked += 1;
        for (const s of item.sources) recipeIds.add(s.recipeId);
      }
    }
    return {
      total,
      checked,
      remaining: total - checked,
      recipesCount: recipeIds.size,
      pct: total > 0 ? Math.round((checked / total) * 100) : 0,
    };
  }, [groups]);

  const visibleGroups = useMemo(() => {
    if (!hideChecked) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => !item.checked),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, hideChecked]);

  const handleCopy = async () => {
    const md = formatGroceryListMarkdown(weekLabel, groups);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const amount = Number(customAmount);
    if (!name) {
      setFormError('Enter an item name.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
      setFormError('Enter a positive quantity.');
      return;
    }
    setFormError('');
    onAddCustomItem({
      name,
      amount,
      unit: customUnit,
      category: customAisle,
    });
    setCustomName('');
    setCustomAmount('1');
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#DFE4E0]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#141816] tracking-tight">
            Grocery checklist
          </h1>
          <p className="text-sm text-[#67726B] mt-1 tabular-nums">
            Week of {weekLabel} · Automatically compiled and scaled from scheduled meals
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => setHideChecked((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              hideChecked
                ? 'bg-[#E8F1EB] border-[#166534]/30 text-[#14532D]'
                : 'bg-white border-[#DFE4E0] text-[#4A544E] hover:text-[#141816]'
            }`}
          >
            {hideChecked ? 'Showing remaining' : 'Hide checked'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={stats.total === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DFE4E0] hover:bg-[#EFF2EF] rounded-lg text-[#141816] transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy list
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={stats.total === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DFE4E0] hover:bg-[#EFF2EF] rounded-lg text-[#141816] transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      {/* Flat Summary Metric Strip */}
      <div className="bg-white border border-[#DFE4E0] rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DFE4E0]">
          <div className="p-4">
            <div className="text-xs text-[#67726B]">Items needed</div>
            <div
              data-testid="grocery-total-count"
              className="font-mono text-2xl font-semibold text-[#141816] tabular-nums mt-1"
            >
              {stats.total}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#67726B]">Collected</div>
            <div
              data-testid="grocery-checked-count"
              className="font-mono text-2xl font-semibold text-[#166534] tabular-nums mt-1"
            >
              {stats.checked}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#67726B]">Meals scheduled</div>
            <div className="font-mono text-2xl font-semibold text-[#141816] tabular-nums mt-1">
              {mealCount}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#67726B]">Recipes covered</div>
            <div className="font-mono text-2xl font-semibold text-[#141816] tabular-nums mt-1">
              {stats.recipesCount}
            </div>
          </div>
        </div>
        <div className="h-1 bg-[#EFF2EF] w-full">
          <div
            className="h-full bg-[#166534] transition-all duration-300"
            style={{ width: `${stats.pct}%` }}
          />
        </div>
      </div>

      {/* Add Custom Grocery Item */}
      <form
        onSubmit={handleAddSubmit}
        noValidate
        className="bg-white border border-[#DFE4E0] rounded-xl p-4 no-print"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={customName}
            onChange={(e) => {
              setCustomName(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="Add extra item (e.g. Oat milk, Sea salt)"
            aria-label="Custom grocery item name"
            maxLength={80}
            className="flex-1 min-w-[200px] h-10 px-3 text-sm bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          />
          <input
            type="number"
            step="0.25"
            min="0.25"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            aria-label="Custom item quantity"
            className="w-20 h-10 px-2.5 text-sm font-mono tabular-nums bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          />
          <select
            value={customUnit}
            onChange={(e) => setCustomUnit(e.target.value)}
            aria-label="Custom item unit"
            className="h-10 px-2.5 text-sm bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          >
            {COMMON_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <select
            value={customAisle}
            onChange={(e) => setCustomAisle(e.target.value as GroceryAisle)}
            aria-label="Custom item aisle"
            className="h-10 px-2.5 text-sm bg-[#F6F7F6] border border-[#DFE4E0] rounded-lg text-[#141816] focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          >
            {GROCERY_AISLES.map((aisle) => (
              <option key={aisle} value={aisle}>
                {aisle}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add item
          </button>
        </div>
        {formError && <p className="text-xs text-[#B91C1C] mt-2">{formError}</p>}
      </form>

      {/* Categorized Aisle Checklist */}
      {visibleGroups.length === 0 ? (
        <div className="bg-white border border-[#DFE4E0] rounded-xl py-16 px-6 text-center">
          <h2 className="font-display text-xl font-semibold text-[#141816] mb-2">
            {stats.total > 0 && hideChecked
              ? 'Everything is checked off'
              : 'Your grocery list is empty'}
          </h2>
          <p className="text-sm text-[#67726B] mb-5">
            {stats.total > 0 && hideChecked
              ? 'Toggle "Showing remaining" to review collected items.'
              : 'Schedule recipes onto the 7-day calendar and every ingredient will compile automatically here.'}
          </p>
          {stats.total === 0 && (
            <button
              type="button"
              onClick={onGoToPlanner}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#166534] text-white hover:bg-[#14532D] transition-colors cursor-pointer"
            >
              Open weekly planner
            </button>
          )}
        </div>
      ) : (
        <div className="columns-1 md:columns-2 gap-5 space-y-5">
          {visibleGroups.map((group) => {
            const aisleTotal = group.items.length;
            const aisleChecked = group.items.filter((i) => i.checked).length;
            return (
              <section
                key={group.category}
                aria-label={`${group.category} aisle`}
                className="break-inside-avoid bg-white border border-[#DFE4E0] rounded-xl overflow-hidden"
              >
                <div className="flex items-baseline justify-between px-5 py-3.5 border-b border-[#DFE4E0] bg-[#FAFBF9]">
                  <h2 className="font-display text-base font-semibold text-[#141816]">
                    {group.category}
                  </h2>
                  <span className="font-mono text-xs text-[#67726B] tabular-nums">
                    {aisleChecked}/{aisleTotal}
                  </span>
                </div>

                <ul className="divide-y divide-[#EFF2EF]">
                  {group.items.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-start gap-3 px-5 py-3 hover:bg-[#FAFBF9] transition-colors"
                    >
                      <input
                        id={`chk-${item.key}`}
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => onToggleItem(item)}
                        className="mt-1 w-4 h-4 accent-[#166534] rounded cursor-pointer shrink-0"
                      />
                      <label
                        htmlFor={`chk-${item.key}`}
                        className="flex-1 min-w-0 cursor-pointer select-none"
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <span
                            className={`text-sm font-medium ${
                              item.checked
                                ? 'line-through text-[#89948D]'
                                : 'text-[#141816]'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span
                            className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${
                              item.checked ? 'text-[#89948D]' : 'text-[#166534]'
                            }`}
                          >
                            {item.displayAmount}
                          </span>
                        </div>
                        {item.sources.length > 0 ? (
                          <div className="text-[11px] text-[#67726B] mt-0.5 truncate">
                            {item.sources
                              .map((s) => `${s.recipeTitle} (${s.amountDisplay})`)
                              .join(' · ')}
                          </div>
                        ) : (
                          <div className="text-[11px] text-[#67726B] mt-0.5">
                            Added manually
                          </div>
                        )}
                      </label>
                      {item.isCustom && item.customId && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomItem(item.customId!)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1 text-[#89948D] hover:text-[#B91C1C] rounded hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer shrink-0 no-print"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
