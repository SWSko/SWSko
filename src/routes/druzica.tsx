import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage } from "@/components/SatellitePage";
import { satellitePageHead } from "@/lib/satellite-head";

export const Route = createFileRoute("/druzica")({
  ssr: false,
  head: () => satellitePageHead("SK"),
  component: () => <SatellitePage country="SK" />,
});
