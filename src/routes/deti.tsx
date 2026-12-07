import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/deti")({
  head: () => ({
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap",
      },
    ],
  }),
  component: KidsLayout,
});

/** Spoločný rámec sekcie Pre deti – vlastný svetlý a farebný vzhľad. */
function KidsLayout() {
  return (
    <div className="kids-theme min-h-screen">
      <Outlet />
    </div>
  );
}
