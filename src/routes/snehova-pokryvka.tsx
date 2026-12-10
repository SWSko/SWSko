import { createFileRoute, redirect } from "@tanstack/react-router";

/** Snehová pokrývka je záložka „Sneh“ na stránke Hlásenia – stará adresa presmeruje. */
export const Route = createFileRoute("/snehova-pokryvka")({
  beforeLoad: () => {
    throw redirect({ href: "/hlasenia?zobrazit=sneh", replace: true });
  },
});
