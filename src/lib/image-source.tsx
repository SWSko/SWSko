/** Obrázok mapy pre koláž: tlačidlo „Stiahnuť obrázok“ ponúkne svoj generátor nástroju v administrácii. */
import { createContext, useContext, useEffect, useRef } from "react";

export type ImageRender = () => Promise<{ dataUrl: string; blob: Blob }>;

/** Mimo koláže je hodnota null a `useImageSource` nerobí nič. */
export const ImageSourceContext = createContext<((render: ImageRender | null) => void) | null>(
  null,
);

/** Ponúkne generátor obrázka; `null`, kým nie sú načítané údaje. */
export function useImageSource(render: ImageRender | null) {
  const register = useContext(ImageSourceContext);
  const latest = useRef(render);
  latest.current = render;
  const ready = !!render;
  useEffect(() => {
    if (!register || !ready) return;
    register(() => latest.current!());
    return () => register(null);
  }, [register, ready]);
}
