import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage, satellitePageHead } from "@/components/SatellitePage";

export const Route = createFileRoute("/at/druzica")({
  ssr: false,
  head: () => satellitePageHead("AT"),
  component: () => <SatellitePage country="AT" />,
});
