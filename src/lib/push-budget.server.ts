import { AsyncLocalStorage } from "node:async_hooks";

/** Jedno odoslanie upozornenia v rámci behu úlohy – ide do záznamu úlohy. */
export type PushLogEntry = {
  /** okres (alebo oblasť), ktorej sa upozornenie týkalo; inak nadpis správy */
  area: string;
  subs: number;
  sent: number;
  /** push služba správu trvalo odmietla */
  rejected: number;
  /** odber už neplatí a bol zmazaný */
  removed: number;
  queued: number;
};

export type PushError = { id: string; error: string };

/**
 * Koľko push správ ešte smie odísť priamo v tomto behu servera. Úloha, ktorá
 * v jednom behu upozorní viac okresov, si delí jeden spoločný rozpočet –
 * strop servera na odchádzajúce požiadavky platí na celý beh, nie na okres.
 * V tom istom behu sa zbierajú aj výsledky odoslaní, aby sa do databázy
 * zapísali naraz na konci (každý dopyt sa ráta do toho istého stropu).
 */
type Run = { left: number; log: PushLogEntry[]; sentIds: string[]; errors: PushError[] };

const storage = new AsyncLocalStorage<Run>();

/** Spustí prácu so spoločným rozpočtom okamžitých push správ. */
export function withPushBudget<T>(limit: number, fn: () => Promise<T>): Promise<T> {
  return storage.run({ left: limit, log: [], sentIds: [], errors: [] }, fn);
}

/** Vezme z rozpočtu najviac `wanted` správ; bez rozpočtu (jedno odoslanie na beh) platí `limit`. */
export function takePushBudget(wanted: number, limit: number): number {
  const run = storage.getStore();
  if (!run) return Math.min(wanted, limit);
  const granted = Math.max(0, Math.min(wanted, run.left));
  run.left -= granted;
  return granted;
}

/**
 * Odloží výsledok odoslania do behu úlohy. Vracia false, ak žiadny beh
 * neprebieha (napr. test z profilu) – vtedy ho volajúci zapíše hneď.
 */
export function notePushResult(
  entry: PushLogEntry | null,
  sentIds: string[],
  errors: PushError[],
): boolean {
  const run = storage.getStore();
  if (!run) return false;
  if (entry) run.log.push(entry);
  run.sentIds.push(...sentIds);
  run.errors.push(...errors);
  return true;
}

/** Vyberie nazbierané výsledky behu (a vyprázdni ich). */
export function takePushResults(): { log: PushLogEntry[]; sentIds: string[]; errors: PushError[] } {
  const run = storage.getStore();
  if (!run) return { log: [], sentIds: [], errors: [] };
  const out = { log: run.log, sentIds: run.sentIds, errors: run.errors };
  run.log = [];
  run.sentIds = [];
  run.errors = [];
  return out;
}
