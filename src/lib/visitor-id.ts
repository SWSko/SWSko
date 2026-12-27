const ID_KEY = "sws.visitor.id";
let fallback: string | null = null;

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Anonymné ID prehliadača; bez localStorage (súkromný režim) platí do zatvorenia stránky. */
export function visitorId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = newId();
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return (fallback ??= newId());
  }
}
