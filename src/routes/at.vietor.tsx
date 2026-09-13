import { createFileRoute, redirect } from "@tanstack/react-router";

/** Oblasť sa volí priamo na mapovej stránke — presmerujeme na spoločnú mapu strednej Európy. */
export const Route = createFileRoute("/at/vietor")({
  beforeLoad: () => {
    throw redirect({ href: "/vietor?oblast=CE" });
  },
  component: () => null,
});
