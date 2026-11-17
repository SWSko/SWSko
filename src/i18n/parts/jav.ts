/** Preklady: názvy poveternostných javov v hláseniach */

export const sk = {
  "jav.Búrka": "Búrka",
  "jav.Krupobitie": "Krupobitie",
  "jav.Silný vietor": "Silný vietor",
  "jav.Dážď": "Dážď",
  "jav.Prívalový dážď": "Prívalový dážď",
  "jav.Silný dážď": "Silný dážď",
  "jav.Záplava": "Záplava",
  "jav.Sneženie": "Sneženie",
  "jav.Poľadovica": "Poľadovica",
  "jav.Tornádo / húľava": "Tornádo / húľava",
  "jav.Hmla": "Hmla",
  "jav.Vysoké teploty": "Vysoká teplota vzduchu",
  "jav.Mráz": "Mráz",
  "jav.Iné": "Iné",
} as const;

export const en: Partial<Record<keyof typeof sk, string>> = {
  "jav.Búrka": "Thunderstorm",
  "jav.Krupobitie": "Hail",
  "jav.Silný vietor": "Strong wind",
  "jav.Dážď": "Rain",
  "jav.Prívalový dážď": "Torrential rain",
  "jav.Silný dážď": "Heavy rain",
  "jav.Záplava": "Flood",
  "jav.Sneženie": "Snowfall",
  "jav.Poľadovica": "Black ice",
  "jav.Tornádo / húľava": "Tornado / squall",
  "jav.Hmla": "Fog",
  "jav.Vysoké teploty": "High temperatures",
  "jav.Mráz": "Frost",
  "jav.Iné": "Other",
};

export const de: Partial<Record<keyof typeof sk, string>> = {
  "jav.Búrka": "Gewitter",
  "jav.Krupobitie": "Hagel",
  "jav.Silný vietor": "Starker Wind",
  "jav.Dážď": "Regen",
  "jav.Prívalový dážď": "Platzregen",
  "jav.Silný dážď": "Starkregen",
  "jav.Záplava": "Überschwemmung",
  "jav.Sneženie": "Schneefall",
  "jav.Poľadovica": "Glatteis",
  "jav.Tornádo / húľava": "Tornado / Sturmböe",
  "jav.Hmla": "Nebel",
  "jav.Vysoké teploty": "Hohe Temperaturen",
  "jav.Mráz": "Frost",
  "jav.Iné": "Sonstiges",
};
