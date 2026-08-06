import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { hasRole } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";

/** Zistí, či je prihlásený používateľ admin alebo moderátor. */
export function useIsStaff() {
  const check = useServerFn(hasRole);
  const { user, loading } = useCurrentUser();

  const query = useQuery({
    queryKey: ["is-staff", user?.id ?? null],
    enabled: !loading && !!user,
    queryFn: async () => {
      const [admin, moderator] = await Promise.all([
        check({ data: { role: "admin" } }).catch(() => false),
        check({ data: { role: "moderator" } }).catch(() => false),
      ]);
      return { isAdmin: !!admin, isModerator: !!moderator, isStaff: !!admin || !!moderator };
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return {
    isLoading: loading || (!!user && query.isLoading),
    isAdmin: query.data?.isAdmin ?? false,
    isModerator: query.data?.isModerator ?? false,
    isStaff: query.data?.isStaff ?? false,
  };
}
