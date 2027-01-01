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
      <Title className="mt-1 text-balance text-[1.7rem] font-bold leading-tight tracking-tight sm:text-5xl">
        {title}
      </Title>
      {lead && (
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground sm:mt-3 sm:text-lg">
          {lead}
        </p>
      )}
      <StoryNums data={data} className="my-6 hidden sm:grid" />
    </header>
  );
}

/** Hlavné čísla; na mobile sú až pod mapou, aby bola mapa hneď po otvorení na očiach. */
export function StoryNums({ data, className }: { data: StoryData; className: string }) {
  return (
    <dl className={`grid-cols-2 gap-x-5 border-y border-border/60 lg:grid-cols-4 ${className}`}>
      {data.nums.map((n, i) => (
        <div key={i} className="flex flex-col-reverse justify-end py-2.5 sm:py-3">
          <dt className="text-[13px] leading-snug text-muted-foreground sm:text-sm">{n.label}</dt>
          <dd className="text-xl font-bold tracking-tight sm:text-3xl">
            {n.value} <span className="text-sm font-medium sm:text-base">{n.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
