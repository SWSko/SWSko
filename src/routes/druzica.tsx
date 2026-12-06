import { createFileRoute } from "@tanstack/react-router";
import { SatellitePage, satellitePageHead } from "@/components/SatellitePage";

export const Route = createFileRoute("/druzica")({
  ssr: false,
  head: () => satellitePageHead("SK"),
  component: () => <SatellitePage country="SK" />,
});
