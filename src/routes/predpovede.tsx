import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/predpovede")({
  component: () => <Outlet />,
});
