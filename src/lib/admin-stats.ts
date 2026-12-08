import type { CountryHealth } from "@/lib/station-health";

/** Typy súhrnov pre administráciu – do prehliadača idú len počty, nie údaje jednotlivcov. */
export type ReportCount = { manual: number; auto: number };
export type ReportStats = {
  days: ({ day: string } & ReportCount)[];
  types: ({ typ: string } & ReportCount)[];
  countries: ({ country: string } & ReportCount)[];
  okresy: ({ okres: string; country: string } & ReportCount)[];
  hours: { hour: number; manual: number }[];
  reporters: number;
  top_reporters: { name: string; n: number }[];
};

export type PushStats = {
  total: number;
  signedIn: number;
  anonymous: number;
  users: number;
  new7: number;
  new30: number;
  prefs: { key: string; n: number }[];
  quiet: number;
  countries: { code: string; n: number }[];
  okresy: { okres: string; n: number }[];
  noOkres: number;
  bell24: { type: string; n: number }[];
  targeted: { kind: string; n: number; okresy: string[] }[];
  targetedFrom: string | null;
};

export type StationHealthStats = { checkedAt: string; countries: CountryHealth[] };
