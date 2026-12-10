import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ChevronDown, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Kompaktný riadok zoznamu pre mobil: malý náhľad vľavo, meta a nadpis vpravo. */
export function CompactListRow({
  link,
  image,
  title,
  meta,
}: {
  link: LinkProps;
  image?: string | null;
  title: string;
  meta: ReactNode;
}) {
  return (
    <li>
      <Link
        {...link}
        className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-2.5 transition-colors hover:border-primary/40"
      >
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/40">
          {image ? (
            <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-muted-foreground/60" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] text-muted-foreground">{meta}</span>
          <span className="mt-0.5 line-clamp-2 block text-sm font-semibold leading-snug">
            {title}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Tlačidlo „Načítať ďalšie“ pod zoznamom. */
export function LoadMore({
  shown,
  total,
  onMore,
}: {
  shown: number;
  total: number;
  onMore: () => void;
}) {
  if (shown >= total) return null;
  return (
    <div className="mt-6 flex justify-center">
      <Button variant="outline" onClick={onMore}>
        <ChevronDown className="h-4 w-4" />
        Načítať ďalšie ({total - shown})
      </Button>
    </div>
  );
}
