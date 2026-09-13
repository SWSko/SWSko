import { createFileRoute, redirect } from "@tanstack/react-router";

/** Oblasť sa volí priamo na mapovej stránke — presmerujeme na spoločnú mapu strednej Európy. */
export const Route = createFileRoute("/cz/blesky")({
  beforeLoad: () => {
    throw redirect({ href: "/blesky?oblast=CE" });
  },
  component: () => null,
});
