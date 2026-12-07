import { useSyncExternalStore } from "react";

/** Pokrok dieťaťa v sekcii Pre deti – len v tomto prehliadači. */
export type KidsProgress = {
  read: string[];
  quiz: Record<string, { best: number; total: number }>;
  /** veľký kvíz zo všetkých tém */
  big?: { best: number; total: number };
  name?: string;
};

const KEY = "sws-kids-progress";
const EMPTY: KidsProgress = { read: [], quiz: {} };
const listeners = new Set<() => void>();
let cache: KidsProgress | null = null;
let cacheRaw: string | null = null;

function load(): KidsProgress {
  if (typeof window === "undefined") return EMPTY;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (cache && raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const p = raw ? (JSON.parse(raw) as Partial<KidsProgress>) : {};
    cache = {
      read: Array.isArray(p.read) ? p.read : [],
      quiz: p.quiz && typeof p.quiz === "object" ? p.quiz : {},
      big: p.big,
      name: typeof p.name === "string" ? p.name : undefined,
    };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function save(next: KidsProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* súkromný režim */
  }
  cache = null;
  listeners.forEach((l) => l());
}

export function markTopicRead(slug: string) {
  const p = load();
  if (p.read.includes(slug)) return;
  save({ ...p, read: [...p.read, slug] });
}

export function saveQuizResult(slug: string | "big", score: number, total: number) {
  const p = load();
  if (slug === "big") {
    if (p.big && p.big.best / p.big.total >= score / total) return;
    save({ ...p, big: { best: score, total } });
    return;
  }
  const prev = p.quiz[slug];
  if (prev && prev.best / prev.total >= score / total) return;
  save({ ...p, quiz: { ...p.quiz, [slug]: { best: score, total } } });
}

export function saveKidName(name: string) {
  save({ ...load(), name: name.slice(0, 40) });
}

export function resetKidsProgress() {
  save({ read: [], quiz: {} });
}

/** Kvíz je „splnený“ od 60 % správnych odpovedí. */
export function quizPassed(r?: { best: number; total: number }) {
  return !!r && r.total > 0 && r.best / r.total >= 0.6;
}

export function useKidsProgress(): KidsProgress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    load,
    () => EMPTY,
  );
}
