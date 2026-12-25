import { createFileRoute, redirect } from "@tanstack/react-router";

/** Mapová konzola je zrušená; staré odkazy vedú na radar. */
export const Route = createFileRoute("/mapa")({
  beforeLoad: () => {
    throw redirect({ to: "/radar", statusCode: 301 });
  },
});
