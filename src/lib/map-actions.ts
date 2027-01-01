import type { LucideIcon } from "lucide-react";

export type MapActionItem = {
  id: string;
  label: string;
  menuLabel: string;
  icon: LucideIcon;
  order: number;
  busy: boolean;
  disabled: boolean;
  progress: string;
  run: () => void;
};

/** Zoznam akcií jednej stránky mapy, zoradený podľa `order`. */
export function createActionStore() {
  let items: MapActionItem[] = [];
  const listeners = new Set<() => void>();
  const update = (next: MapActionItem[]) => {
    items = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set: (item: MapActionItem) =>
      update([...items.filter((a) => a.id !== item.id), item].sort((a, b) => a.order - b.order)),
    remove: (id: string) => update(items.filter((a) => a.id !== id)),
  };
}
export type ActionStore = ReturnType<typeof createActionStore>;
