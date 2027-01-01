import { Film } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { createActionStore, type MapActionItem } from "./map-actions";

const item = (id: string, order: number, busy = false): MapActionItem => ({
  id,
  label: id,
  menuLabel: id,
  icon: Film,
  order,
  busy,
  disabled: false,
  progress: "",
  run: () => {},
});

describe("createActionStore", () => {
  it("drží akcie zoradené a pri zmene stavu ich nezdvojí", () => {
    const store = createActionStore();
    store.set(item("video", 90));
    store.set(item("hodina", 10));
    store.set(item("video", 90, true));
    expect(store.get().map((a) => a.id)).toEqual(["hodina", "video"]);
    expect(store.get()[1]!.busy).toBe(true);
  });

  it("odobratie akcie oznámi odberateľom", () => {
    const store = createActionStore();
    store.set(item("video", 90));
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    store.remove("video");
    stop();
    store.set(item("hodina", 10));
    expect(store.get().map((a) => a.id)).toEqual(["hodina"]);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
