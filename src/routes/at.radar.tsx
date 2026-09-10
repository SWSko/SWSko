import { createFileRoute, redirect } from "@tanstack/react-router";

/** Radar je od teraz spoločný celoeurópsky (OPERA). */
export const Route = createFileRoute("/at/radar")({
  beforeLoad: () => {
    throw redirect({ to: "/radar" });
  },
});
