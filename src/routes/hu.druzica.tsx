import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage } from "@/components/SatellitePage";
import { satellitePageHead } from "@/lib/satellite-head";

export const Route = createFileRoute("/hu/druzica")({
  ssr: false,
  head: () => satellitePageHead("HU"),
  component: () => <SatellitePage country="HU" />,
});
