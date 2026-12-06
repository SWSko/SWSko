import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage, satellitePageHead } from "@/components/SatellitePage";

export const Route = createFileRoute("/cz/druzica")({
  ssr: false,
  head: () => satellitePageHead("CZ"),
  component: () => <SatellitePage country="CZ" />,
});
