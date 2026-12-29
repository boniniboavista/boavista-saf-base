import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { canAccess, homeFor } from "@/lib/access";

export const Route = createFileRoute("/_authenticated")({ ssr: false, component: AuthenticatedLayout });

function AuthenticatedLayout() {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const allowed = !!profile && canAccess(profile.role, pathname);

  useEffect(() => {
    if (loading) return;
    if (!profile) navigate({ to: "/auth", replace: true });
    else if (!allowed) navigate({ to: homeFor(profile.role), replace: true });
  }, [loading, profile, allowed, navigate]);

  if (loading || !allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
