import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ARTICLE_DISTRICTS,
  ARTICLE_FOCUS,
  ARTICLE_LENGTHS,
  ARTICLE_STYLES,
  DISTRICT_GROUPS,
  MAX_ARTICLE_DAYS,
  districtLabel,
  type ArticleOptions,
} from "@/lib/ai-article-options";
import { okresToSlug } from "@/lib/okres-slug";

function Chip(props: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={props.onClick}
      className={`min-h-9 cursor-pointer rounded-full border px-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        props.on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary"
      }`}
    >
      {props.children}
    </button>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 text-sm font-medium text-foreground">
        {title}
        {hint && <span className="font-normal text-muted-foreground"> · {hint}</span>}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Toggle(props: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer text-sm font-medium text-foreground">
        {props.label}
        <span className="block font-normal text-muted-foreground">{props.hint}</span>
      </label>
      <Switch id={id} checked={props.checked} onCheckedChange={props.onChange} />
    </div>
  );
}

function DistrictPicker(props: { value: string[]; onChange: (list: string[]) => void }) {
  const [query, setQuery] = useState("");
  const { value, onChange } = props;
  const q = okresToSlug(query);
  const groups = DISTRICT_GROUPS.map((g) => ({
    ...g,
    shown: q
      ? g.districts.filter((n) => okresToSlug(`${districtLabel(n)} ${g.name}`).includes(q))
      : g.districts,
  })).filter((g) => g.shown.length);
  const set = (names: string[], on: boolean) =>
    onChange(ARTICLE_DISTRICTS.filter((n) => (names.includes(n) ? on : value.includes(n))));
  const link = "cursor-pointer text-sm text-primary hover:underline disabled:opacity-50";
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {value.length
            ? `Vybrané: ${value.length} z ${ARTICLE_DISTRICTS.length}`
            : "Vyber aspoň jeden okres."}
        </span>
        <button type="button" className={link} onClick={() => set(ARTICLE_DISTRICTS, true)}>
          Vybrať všetky
        </button>
        {value.length > 0 && (
          <button type="button" className={link} onClick={() => onChange([])}>
            Zrušiť výber
          </button>
        )}
      </div>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Hľadať okres alebo oblasť"
        aria-label="Hľadať okres alebo oblasť"
        className="mb-3"
      />
      <div className="max-h-64 space-y-3 overflow-y-auto">
        {groups.map((g) => {
          const all = g.shown.every((n) => value.includes(n));
          return (
            <div key={g.name}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">{g.name}</span>
                {g.shown.length > 1 && (
                  <button type="button" className={link} onClick={() => set(g.shown, !all)}>
                    {all ? "Zrušiť" : "Vybrať"}
                    <span className="sr-only"> {g.name}</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {g.shown.map((n) => (
                  <Chip key={n} on={value.includes(n)} onClick={() => set([n], !value.includes(n))}>
                    {districtLabel(n)}
                  </Chip>
                ))}
              </div>
            </div>
          );
        })}
        {!groups.length && <p className="text-sm text-muted-foreground">Taký okres nepoznáme.</p>}
      </div>
    </div>
  );
}

const dayWord = (n: number) => (n === 1 ? "deň" : n < 5 ? "dni" : "dní");

/** Voľby článku: rozsah, dni, forma, dĺžka, zameranie, mapy a vlastný pokyn. */
export function AiArticleForm(props: {
  value: ArticleOptions;
  onChange: (value: ArticleOptions) => void;
}) {
  const { value: o, onChange } = props;
  const set = (patch: Partial<ArticleOptions>) => onChange({ ...o, ...patch });
  const [byDistrict, setByDistrict] = useState(o.districts.length > 0);
  const noteId = useId();
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <p className="text-sm text-foreground">
          <span className="font-medium">Celé Slovensko</span>
          <span className="block text-muted-foreground">je v článku vždy</span>
        </p>
        <Toggle
          label="Aj po oblastiach"
          hint="Západ, Severozápad, Sever, Stred a juh, Východ"
          checked={o.regions}
          onChange={(regions) => set({ regions })}
        />
        <Toggle
          label="Aj po okresoch"
          hint="čitateľ si vyberie svoj okres zo zoznamu"
          checked={byDistrict}
          onChange={(on) => {
            setByDistrict(on);
            if (!on) set({ districts: [] });
          }}
        />
        {byDistrict && (
          <DistrictPicker value={o.districts} onChange={(districts) => set({ districts })} />
        )}
      </div>
      <Group title="Počet dní" hint={o.days > 2 ? "od zajtra, ALADIN pokrýva prvé 2" : "od zajtra"}>
        {Array.from({ length: MAX_ARTICLE_DAYS }, (_, i) => i + 1).map((n) => (
          <Chip key={n} on={o.days === n} onClick={() => set({ days: n })}>
            {n} {dayWord(n)}
          </Chip>
        ))}
      </Group>
      <Group title="Forma" hint={ARTICLE_STYLES.find((s) => s.id === o.style)!.hint}>
        {ARTICLE_STYLES.map((s) => (
          <Chip key={s.id} on={o.style === s.id} onClick={() => set({ style: s.id })}>
            {s.label}
          </Chip>
        ))}
      </Group>
      <Group
        title="Dĺžka"
        hint={`${ARTICLE_LENGTHS.find((l) => l.id === o.length)!.sentences} na deň`}
      >
        {ARTICLE_LENGTHS.map((l) => (
          <Chip key={l.id} on={o.length === l.id} onClick={() => set({ length: l.id })}>
            {l.label}
          </Chip>
        ))}
      </Group>
      <Group title="Zamerať sa na" hint="nepovinné">
        {ARTICLE_FOCUS.map((f) => {
          const on = o.focus.includes(f.id);
          return (
            <Chip
              key={f.id}
              on={on}
              onClick={() =>
                set({ focus: on ? o.focus.filter((x) => x !== f.id) : [...o.focus, f.id] })
              }
            >
              {f.label}
            </Chip>
          );
        })}
      </Group>
      <Toggle
        label="Výškové mapy"
        hint="500 a 850 hPa, prvá je úvodný obrázok"
        checked={o.maps}
        onChange={(maps) => set({ maps })}
      />
      <div>
        <label htmlFor={noteId} className="mb-2 block text-sm font-medium text-foreground">
          Pokyn pre AI <span className="font-normal text-muted-foreground">· nepovinné</span>
        </label>
        <Textarea
          id={noteId}
          value={o.note}
          maxLength={500}
          rows={3}
          onChange={(e) => set({ note: e.target.value })}
          placeholder="Napr. spomeň Silvester a cestovanie cez hory"
        />
      </div>
    </div>
  );
}
