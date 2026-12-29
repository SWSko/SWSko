import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage } from "@/components/SatellitePage";
import { satellitePageHead } from "@/lib/satellite-head";

export const Route = createFileRoute("/at/druzica")({
  ssr: false,
  head: () => satellitePageHead("AT"),
  component: () => <SatellitePage country="AT" />,
});
