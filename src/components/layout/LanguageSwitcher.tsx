import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LANGS, LANG_LABELS, LANG_NAMES, useLanguage } from "@/i18n";

/** Prepínač jazyka SK / EN / DE. */
export default function LanguageSwitcher() {
  const { lang, setLang, t } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("common.language")}
        title={t("common.language")}
        className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-[12px] font-semibold text-muted-foreground outline-none transition-colors hover:bg-accent/40 hover:text-foreground"
      >
        <Languages className="h-4 w-4" />
        {LANG_LABELS[lang]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[2100] border-border/60 bg-card/95 backdrop-blur">
        {LANGS.map((code) => (
          <DropdownMenuItem
            key={code}
            onSelect={() => setLang(code)}
            className={`cursor-pointer text-sm ${code === lang ? "text-primary" : ""}`}
          >
            <span className="mr-2 font-semibold">{LANG_LABELS[code]}</span>
            {LANG_NAMES[code]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
