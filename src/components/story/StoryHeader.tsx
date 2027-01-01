import { storyPeriod, type StoryData } from "@/lib/weather-story";

/** Nadpis, úvod a štyri hlavné čísla príbehu. */
export function StoryHeader({
  title,
  lead,
  data,
  as: Title = "h1",
}: {
  title: string;
  lead: string;
  data: StoryData;
  as?: "h1" | "h2";
}) {
  return (
    <header>
      <p className="text-sm font-semibold text-primary first-letter:uppercase">
        {storyPeriod(data)}
      </p>
      <Title className="mt-1 text-balance text-3xl font-bold tracking-tight sm:text-5xl">
        {title}
      </Title>
      {lead && (
        <p className="mt-3 max-w-[62ch] text-base text-muted-foreground sm:text-lg">{lead}</p>
      )}
      <dl className="my-6 grid grid-cols-2 gap-x-5 border-y border-border/60 lg:grid-cols-4">
        {data.nums.map((n, i) => (
          <div key={i} className="flex flex-col-reverse justify-end py-3">
            <dt className="text-sm leading-snug text-muted-foreground">{n.label}</dt>
            <dd className="text-2xl font-bold tracking-tight sm:text-3xl">
              {n.value} <span className="text-base font-medium">{n.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
