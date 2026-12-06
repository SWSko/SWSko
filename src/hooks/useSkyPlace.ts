import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  SKY_PLACES,
  findPlaceByOkres,
  findSkyPlace,
  nearestOkresName,
  type SkyPlace,
} from "@/lib/astro";

const STORAGE_KEY = "sws-sky-place";

/** Odkiaľ je zvolené miesto: predvolené, z profilu, ručne zvolené alebo z polohy zariadenia. */
export type SkyPlaceSource = "default" | "profile" | "saved" | "gps";

function readSaved(): SkyPlace | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SkyPlace>;
    if (v.id === "gps" && typeof v.lat === "number" && typeof v.lon === "number") {
      return { id: "gps", name: v.name ?? "Moja poloha", lat: v.lat, lon: v.lon };
    }
    return typeof v.id === "string" ? (findSkyPlace(v.id) ?? null) : null;
  } catch {
    return null;
  }
}

function save(place: SkyPlace) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(place));
  } catch {
    /* localStorage nedostupné */
  }
}

/**
 * Miesto pre astronomické výpočty. Poradie: voľba uložená v zariadení →
 * domovský okres z profilu → stred Slovenska. Poloha zo zariadenia sa
 * ukladá len lokálne (zaokrúhlená na ~1 km) a nikam sa neposiela.
 */
export function useSkyPlace() {
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
    staleTime: 10 * 60_000,
  });

  const [place, setPlaceState] = useState<SkyPlace>(SKY_PLACES[0]!);
  const [source, setSource] = useState<SkyPlaceSource>("default");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = readSaved();
    if (saved) {
      setPlaceState(saved);
      setSource(saved.id === "gps" ? "gps" : "saved");
    }
  }, []);

  // okres z profilu, kým si používateľ nič nevybral
  const homeOkres =
    profile && (profile.home_country ?? "SK") === "SK" ? profile.home_okres : null;
  useEffect(() => {
    if (!homeOkres || source !== "default") return;
    const p = findPlaceByOkres(homeOkres);
    if (p.id !== SKY_PLACES[0]!.id) {
      setPlaceState(p);
      setSource("profile");
    }
  }, [homeOkres, source]);

  const setPlace = useCallback((p: SkyPlace) => {
    setPlaceState(p);
    setSource(p.id === "gps" ? "gps" : "saved");
    setError(null);
    save(p);
  }, []);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setError("Zariadenie nepodporuje zisťovanie polohy.");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Math.round(pos.coords.latitude * 100) / 100;
        const lon = Math.round(pos.coords.longitude * 100) / 100;
        const okres = nearestOkresName(lat, lon);
        setPlace({
          id: "gps",
          name: okres ? `Moja poloha (okres ${okres})` : "Moja poloha",
          lat,
          lon,
        });
      },
      () => {
        setLocating(false);
        setError("Polohu sa nepodarilo zistiť – skontroluj povolenie polohy.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30 * 60_000 },
    );
  }, [setPlace]);

  return { place, setPlace, source, locate, locating, error };
}
