import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage } from "@/components/SatellitePage";
import { satellitePageHead } from "@/lib/satellite-head";

export const Route = createFileRoute("/pl/druzica")({
  ssr: false,
  head: () => satellitePageHead("PL"),
  component: () => <SatellitePage country="PL" />,
});
