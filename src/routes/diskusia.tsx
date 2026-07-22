import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/diskusia")({
  component: () => <Outlet />,
});
