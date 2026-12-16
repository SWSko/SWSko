import type { ImgCountry } from "@/lib/country-image";
import type { StationReading } from "@/lib/station-types";

type StationLoader = () => Promise<{ stations: StationReading[] }>;

/** Explicit dispatch prevents unsupported branches from borrowing another country's data. */
export async function loadCountryExportStations(
  country: ImgCountry,
  loaders: Record<ImgCountry, StationLoader>,
  stations?: StationReading[],
): Promise<StationReading[]> {
  if (stations?.length) return stations;
  return (await loaders[country]()).stations;
}
