import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage, satellitePageHead } from "@/components/SatellitePage";

export const Route = createFileRoute("/hu/druzica")({
  ssr: false,
  head: () => satellitePageHead("HU"),
  component: () => <SatellitePage country="HU" />,
});
