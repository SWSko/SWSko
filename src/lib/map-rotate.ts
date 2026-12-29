import type { Map as LeafletMap } from "leaflet";

/**
 * Po otočení tabletu alebo telefónu znova ukáže celý výrez mapy. Bežná zmena veľkosti
 * (lišta prehliadača, klávesnica) priblíženie používateľa nemení. Vráti upratanie pre useEffect.
 */
export function refitOnRotate(map: LeafletMap, fit: () => void): () => void {
  const query = window.matchMedia("(orientation: landscape)");
  let timer: number | undefined;
  const onChange = () => {
    window.clearTimeout(timer);
    // stránka sa po otočení najprv musí preusporiadať
    timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      fit();
    }, 250);
  };
  query.addEventListener("change", onChange);
  return () => {
    window.clearTimeout(timer);
    query.removeEventListener("change", onChange);
  };
}
