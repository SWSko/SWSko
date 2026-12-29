import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage } from "@/components/SatellitePage";
import { satellitePageHead } from "@/lib/satellite-head";

export const Route = createFileRoute("/cz/druzica")({
  ssr: false,
  head: () => satellitePageHead("CZ"),
  component: () => <SatellitePage country="CZ" />,
});
