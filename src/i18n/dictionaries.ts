import * as core from "./parts/core";
import * as home from "./parts/home";
import * as maps from "./parts/maps";
import * as pages from "./parts/pages";
import * as kids from "./parts/kids";
import * as profile from "./parts/profile";
import * as jav from "./parts/jav";
import * as pages2 from "./parts/pages2";

/** Texty webu – stránka je len po slovensky. */
export const sk = {
  ...core.sk,
  ...home.sk,
  ...maps.sk,
  ...pages.sk,
  ...kids.sk,
  ...profile.sk,
  ...jav.sk,
  ...pages2.sk,
};

export type TranslationKey = keyof typeof sk;
