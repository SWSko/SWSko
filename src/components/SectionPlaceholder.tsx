import type { LucideIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function SectionPlaceholder({
  icon: Icon,
  title,
  desc,
}: {
  icon: LucideIcon;
  title: string;
  desc: string;
}) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5 px-4 py-20 sm:px-6">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary shadow-glow">
        <Icon className="h-6 w-6 text-primary-foreground" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="text-base text-muted-foreground">{desc}</p>
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-accent"
      >
        Späť na hlavnú stránku
      </Link>
    </section>
  );
}