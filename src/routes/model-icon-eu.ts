import { createFileRoute, redirect } from "@tanstack/react-router";

/** ICON-EU je na spoločnej stránke modelov s prepínačom. */
export const Route = createFileRoute("/model-icon-eu")({
  beforeLoad: () => {
    throw redirect({ to: "/model-aladin", search: { model: "icon-eu" }, statusCode: 301 });
  },
});
