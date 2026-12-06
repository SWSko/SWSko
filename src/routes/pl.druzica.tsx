import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage, satellitePageHead } from "@/components/SatellitePage";

export const Route = createFileRoute("/pl/druzica")({
  ssr: false,
  head: () => satellitePageHead("PL"),
  component: () => <SatellitePage country="PL" />,
});
