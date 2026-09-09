import * as core from "./parts/core";
import * as home from "./parts/home";
import * as maps from "./parts/maps";
import * as pages from "./parts/pages";
import * as kids from "./parts/kids";
import * as profile from "./parts/profile";
import * as jav from "./parts/jav";
import * as pages2 from "./parts/pages2";
import * as pages3 from "./parts/pages3";

const PARTS = [core, home, maps, pages, kids, profile, jav, pages2, pages3];

export const sk = {
  ...core.sk,
  ...home.sk,
  ...maps.sk,
  ...pages.sk,
  ...kids.sk,
  ...profile.sk,
  ...jav.sk,
  ...pages2.sk,
  ...pages3.sk,
};

export type TranslationKey = keyof typeof sk;
type Dict = Partial<Record<TranslationKey, string>>;

function merge(lang: "en" | "de"): Dict {
  return Object.assign({}, ...PARTS.map((p) => p[lang])) as Dict;
}

export const en: Dict = merge("en");
export const de: Dict = merge("de");

export const DICTIONARIES = { sk, en, de } as const;
export type Lang = keyof typeof DICTIONARIES;
export const LANGS: Lang[] = ["sk", "en", "de"];
