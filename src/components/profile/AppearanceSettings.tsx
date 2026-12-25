import { CheckIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/hooks/useTheme";
import type { Appearance } from "@/lib/skins";

/** `bg`, `card`, `line`, `accent` = farby malej ukážky. */
const OPTIONS: Array<{
  id: Appearance;
  label: string;
  hint: string;
  bg: string;
  card: string;
  line: string;
  accent: string;
}> = [
  {
    id: "aurora",
    label: "Polárna žiara",
    hint: "Predvolený, tmavomodrý s búrkovými oblakmi",
    bg: "radial-gradient(ellipse at 50% 0%, #1b4672 0%, #070d1a 75%)",
    card: "linear-gradient(150deg, #1a2d4f, #12203a)",
    line: "#2f4a75",
    accent: "linear-gradient(135deg, #00e0ff, #0a7bff)",
  },
  {
    id: "system",
    label: "Podľa zariadenia",
    hint: "Svetlý alebo tmavý podľa telefónu či počítača",
    bg: "linear-gradient(115deg, #eef3f8 50%, #0b1015 50%)",
    card: "linear-gradient(115deg, #ffffff 50%, #151f2b 50%)",
    line: "#64748b",
    accent: "#5dade2",
  },
  {
    id: "light",
    label: "Svetlý",
    hint: "Biele karty, modré prvky",
    bg: "#eef3f8",
    card: "#ffffff",
    line: "#c5d1de",
    accent: "#0f6ea8",
  },
  {
    id: "dark",
    label: "Tmavý",
    hint: "Pôvodný tmavomodrý vzhľad",
    bg: "#0b1015",
    card: "#151f2b",
    line: "#334155",
    accent: "#5dade2",
  },
  {
    id: "neon",
    label: "Limetkový",
    hint: "Tmavosivý so žltozelenými prvkami",
    bg: "#222731",
    card: "#2b3142",
    line: "#7f8f2f",
    accent: "#d4ff00",
  },
];

/** Výber vzhľadu webu; platí hneď a len v tomto prehliadači. */
export default function AppearanceSettings() {
  const { appearance, setAppearance, lightning, setLightning, mounted } = useTheme();
  return (
    <Card className="border-border bg-surface">
      <CardHeader>
        <CardTitle className="text-xl text-foreground">Vzhľad</CardTitle>
      </CardHeader>
      <CardContent>
        <fieldset>
          <legend className="mb-3 text-xs text-muted-foreground">
            Zmena platí hneď, len v tomto zariadení.
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {OPTIONS.map((o) => {
              const on = mounted && appearance === o.id;
              return (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${on ? "border-primary bg-primary/10" : "border-border hover:bg-accent/40"}`}
                >
                  <input
                    type="radio"
                    name="appearance"
                    className="sr-only"
                    checked={on}
                    onChange={() => setAppearance(o.id)}
                  />
                  <span
                    aria-hidden
                    className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-border"
                    style={{ background: o.bg }}
                  >
                    <span
                      className="flex h-9 w-14 flex-col justify-between rounded-md border p-1.5"
                      style={{ background: o.card, borderColor: o.line }}
                    >
                      <span className="h-1 w-8 rounded-full" style={{ background: o.line }} />
                      <span className="h-2.5 w-6 rounded-full" style={{ background: o.accent }} />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.hint}</span>
                  </span>
                  {on ? <CheckIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
                </label>
              );
            })}
          </div>
        </fieldset>
        {mounted && appearance === "aurora" ? (
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border p-3">
            <span>
              <span className="block text-sm font-semibold text-foreground">
                Blýskanie v pozadí
              </span>
              <span className="block text-xs text-muted-foreground">
                Oblaky sa občas jemne rozsvietia. Vypne sa aj samo, ak máš v zariadení obmedzené
                animácie.
              </span>
            </span>
            <Switch checked={lightning} onCheckedChange={setLightning} />
          </label>
        ) : null}
      </CardContent>
    </Card>
  );
}
