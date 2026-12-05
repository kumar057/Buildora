export const KEY = 'buildora-v2-workspace';
export const STAGES = ['Planning', 'Foundation', 'Structure', 'Finishing', 'Completed'];
export const CATEGORIES = ['Materials', 'Labour', 'Equipment', 'Other'];
export const DEFAULT_DESIGN = { wall: '#e4d8c0', roof: '#35443b', floor: '#976b46', floors: 2 };
const LEGACY = ['buildora-projects', 'buildora-design', 'buildora-expenses', 'buildora-quotes'];

export const empty = () => ({ projects: [], expenses: [], quotes: [], budget: 0, design: { ...DEFAULT_DESIGN } });

const text = (v) => String(v ?? '').trim().slice(0, 100);
const money = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Number(v), 1e12) : 0);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const id = (v) => (typeof v === 'string' && v ? v : crypto.randomUUID());
const colour = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);

export const stageProgress = (stage) => Math.max(0, STAGES.indexOf(stage)) * 25;

export function normalize(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const design = src.design || {};
  return {
    projects: list(src.projects).map((p) => {
      const stage = STAGES.includes(p.stage) ? p.stage : p.done ? 'Completed' : 'Planning';
      const progress = Number.isFinite(p.progress) ? Math.min(100, Math.max(0, p.progress)) : stageProgress(stage);
      return { id: id(p.id), name: text(p.name), stage, progress, amount: money(p.amount) };
    }),
    expenses: list(src.expenses).map((e) => ({
      id: id(e.id), name: text(e.name ?? e.expenseName), amount: money(e.amount ?? e.expenseAmount),
      category: CATEGORIES.includes(e.category ?? e.expenseCategory) ? e.category ?? e.expenseCategory : 'Other',
    })),
    quotes: list(src.quotes).map((q) => ({
      id: id(q.id), name: text(q.name ?? q.supplierName), item: text(q.item ?? q.quoteItem ?? 'General'),
      amount: money(q.amount ?? q.quoteAmount),
    })),
    budget: money(src.budget),
    design: {
      wall: colour(design.wall, DEFAULT_DESIGN.wall),
      roof: colour(design.roof, DEFAULT_DESIGN.roof),
      floor: colour(design.floor, DEFAULT_DESIGN.floor),
      floors: [1, 2, 3].includes(Number(design.floors ?? design.levels)) ? Number(design.floors ?? design.levels) : 2,
    },
  };
}

const fromLegacy = (d) => normalize({
  projects: d['buildora-projects'], expenses: d['buildora-expenses'],
  quotes: d['buildora-quotes'], design: d['buildora-design'],
});

/** Reads a cloud row written by either the current app or the original release. */
export function fromBackup(data) {
  if (data?.v2) return normalize(data.v2);
  if (data && LEGACY.some((k) => data[k] != null)) return fromLegacy(data);
  return null;
}

export function load(storage) {
  const read = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
  const current = read(KEY);
  if (current) return normalize(current);
  return fromLegacy(Object.fromEntries(LEGACY.map((k) => [k, read(k)])));
}

/** Groups quotations by item and marks the lowest when there is something to compare. */
export function compareQuotes(quotes) {
  const groups = new Map();
  for (const q of quotes) {
    const k = q.item.toLowerCase();
    groups.set(k, [...(groups.get(k) || []), q]);
  }
  return [...groups.values()].map((g) => {
    const sorted = [...g].sort((a, b) => a.amount - b.amount);
    return { item: sorted[0].item, quotes: sorted, spread: sorted.at(-1).amount - sorted[0].amount };
  });
}
