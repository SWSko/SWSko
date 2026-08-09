import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { Loader2Icon, ShieldAlertIcon } from "lucide-react";
import { useIsStaff } from "@/hooks/useIsStaff";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const { isLoading, isStaff } = useIsStaff();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center px-4 text-center">
        <ShieldAlertIcon className="h-10 w-10 text-destructive" />
        <h1 className="mt-4 text-xl font-semibold">Nemáš oprávnenie</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Do administrácie majú prístup iba administrátori a moderátori. Ak si myslíš, že ide o
          chybu, kontaktuj nás na info@swsko.sk.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Späť na hlavnú stránku
        </Link>
      </div>
    );
  }

  return <Outlet />;
}
