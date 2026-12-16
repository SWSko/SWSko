export type MeteorShower = {
  name: string;
  /** Mesiac a deň maxima (približne rovnaké každý rok). */
  peakMonth: number;
  peakDay: number;
  /** Začiatok a koniec aktivity (mesiac/deň). */
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  /** Zenitová hodinová frekvencia pri ideálnych podmienkach. */
  zhr: number;
  radiant: string;
  note: string;
};

export const METEOR_SHOWERS: MeteorShower[] = [
  {
    name: "Kvadrantidy",
    peakMonth: 1,
    peakDay: 3,
    startMonth: 12,
    startDay: 28,
    endMonth: 1,
    endDay: 12,
    zhr: 110,
    radiant: "Pastier (Boötes)",
    note: "Veľmi krátke, ale bohaté maximum — trvá len niekoľko hodín.",
  },
  {
    name: "Lyridy",
    peakMonth: 4,
    peakDay: 22,
    startMonth: 4,
    startDay: 16,
    endMonth: 4,
    endDay: 25,
    zhr: 18,
    radiant: "Lýra",
    note: "Rýchle meteory, občas s jasnými bolidmi.",
  },
  {
    name: "Éta Akvaridy",
    peakMonth: 5,
    peakDay: 6,
    startMonth: 4,
    startDay: 19,
    endMonth: 5,
    endDay: 28,
    zhr: 20,
    radiant: "Vodnár",
    note: "Zvyšky Halleyho kométy, u nás pozorovateľné len nad ránom.",
  },
  {
    name: "Perzeidy",
    peakMonth: 8,
    peakDay: 12,
    startMonth: 7,
    startDay: 17,
    endMonth: 8,
    endDay: 24,
    zhr: 100,
    radiant: "Perzeus",
    note: "Najobľúbenejší roj roka — teplé noci a vysoká frekvencia.",
  },
  {
    name: "Drakonidy",
    peakMonth: 10,
    peakDay: 8,
    startMonth: 10,
    startDay: 6,
    endMonth: 10,
    endDay: 10,
    zhr: 10,
    radiant: "Drak",
    note: "Nevyspytateľný roj, výnimočne s krátkym výbuchom aktivity.",
  },
  {
    name: "Orionidy",
    peakMonth: 10,
    peakDay: 21,
    startMonth: 10,
    startDay: 2,
    endMonth: 11,
    endDay: 7,
    zhr: 20,
    radiant: "Orión",
    note: "Rýchle meteory s dlhými stopami.",
  },
  {
    name: "Leonidy",
    peakMonth: 11,
    peakDay: 17,
    startMonth: 11,
    startDay: 6,
    endMonth: 11,
    endDay: 30,
    zhr: 15,
    radiant: "Lev",
    note: "Najrýchlejšie meteory zo všetkých hlavných rojov.",
  },
  {
    name: "Geminidy",
    peakMonth: 12,
    peakDay: 14,
    startMonth: 12,
    startDay: 4,
    endMonth: 12,
    endDay: 17,
    zhr: 130,
    radiant: "Blíženci",
    note: "Najbohatší roj roka, jasné a pomalšie meteory.",
  },
  {
    name: "Ursidy",
    peakMonth: 12,
    peakDay: 22,
    startMonth: 12,
    startDay: 17,
    endMonth: 12,
    endDay: 26,
    zhr: 10,
    radiant: "Malý medveď",
    note: "Slabší roj okolo zimného slnovratu, radiant je celú noc vysoko.",
  },
];
