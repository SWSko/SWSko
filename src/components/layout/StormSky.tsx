import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/hooks/useTheme";

const FLASHES = ["sws-flash-1", "sws-flash-2", "sws-flash-3"];
/** Pauza medzi bleskami: 7 – 18 s. */
const nextDelay = () => 7000 + Math.random() * 11000;

/** Vrstvy s bleskami; obrázky sa začnú sťahovať až po ich vykreslení. */
function Lightning() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: number;
    let last = -1;
    const flash = () => {
      // na skrytej karte ani pod oblakmi sa nič neprekresľuje
      if (!document.hidden && window.scrollY < 700) {
        last = (last + 1 + Math.floor(Math.random() * (FLASHES.length - 1))) % FLASHES.length;
        ref.current?.children[last]?.classList.add("sws-flash-on");
      }
      timer = window.setTimeout(flash, nextDelay());
    };
    timer = window.setTimeout(flash, nextDelay());
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div ref={ref}>
      {FLASHES.map((c) => (
        <div
          key={c}
          className={`sws-flash ${c}`}
          onAnimationEnd={(e) => e.currentTarget.classList.remove("sws-flash-on")}
        />
      ))}
    </div>
  );
}

/** Búrkové oblaky za stránkou (vzhľad Polárna žiara) a voliteľné jemné blýskanie. */
export default function StormSky() {
  const { appearance, lightning } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    const sync = () => {
      window.clearTimeout(timer);
      if (mq.matches) setReady(false);
      // až po načítaní stránky, aby obrázky bleskov nezdržali dôležitý obsah
      else timer = window.setTimeout(() => setReady(true), 3000);
    };
    if (document.readyState === "complete") sync();
    else window.addEventListener("load", sync, { once: true });
    mq.addEventListener("change", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", sync);
      mq.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div className="sws-sky" aria-hidden>
      {ready && lightning && appearance === "aurora" ? <Lightning /> : null}
    </div>
  );
}
