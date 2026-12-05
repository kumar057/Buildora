const positive = (n) => Number.isFinite(n) && n > 0;

export function estimate(area, rate, floors = 1, contingency = 0) {
  if (!positive(area) || !positive(rate) || !positive(floors) || !Number.isFinite(contingency) || contingency < 0) {
    throw new Error('Enter positive numbers');
  }
  return Math.round(area * floors * rate * (1 + contingency / 100) * 100) / 100;
}

export const SPLIT = [['Materials', 0.5], ['Labour', 0.3], ['Finishes and services', 0.2]];

export const breakdown = (total) => SPLIT.map(([label, share]) => ({ label, amount: Math.round(total * share) }));

export const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
