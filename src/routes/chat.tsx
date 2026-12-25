import { createFileRoute, redirect } from "@tanstack/react-router";

/** Chat je zrušený; staré odkazy vedú do diskusie. */
export const Route = createFileRoute("/chat")({
  beforeLoad: () => {
    throw redirect({ to: "/diskusia", statusCode: 301 });
  },
});
