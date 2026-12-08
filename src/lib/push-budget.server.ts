import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Koľko push správ ešte smie odísť priamo v tomto behu servera. Úloha, ktorá
 * v jednom behu upozorní viac okresov, si delí jeden spoločný rozpočet –
 * strop servera na odchádzajúce požiadavky platí na celý beh, nie na okres.
 */
type Budget = { left: number };

const storage = new AsyncLocalStorage<Budget>();

/** Spustí prácu so spoločným rozpočtom okamžitých push správ. */
export function withPushBudget<T>(limit: number, fn: () => Promise<T>): Promise<T> {
  return storage.run({ left: limit }, fn);
}

/** Vezme z rozpočtu najviac `wanted` správ; bez rozpočtu (jedno odoslanie na beh) platí `limit`. */
export function takePushBudget(wanted: number, limit: number): number {
  const budget = storage.getStore();
  if (!budget) return Math.min(wanted, limit);
  const granted = Math.max(0, Math.min(wanted, budget.left));
  budget.left -= granted;
  return granted;
}
