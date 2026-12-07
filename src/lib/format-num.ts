/** Číslo s jedným desatinným miestom a slovenskou čiarkou: -0,7 */
export function fmt1(n: number): string {
  return n.toFixed(1).replace(".", ",");
}

/** Teplota v jednotnom tvare: -0,7 °C */
export function fmtC(n: number): string {
  return `${fmt1(n)} °C`;
}
