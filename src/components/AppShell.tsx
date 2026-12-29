import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  FilePlus2,
  History,
  Users,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  BarChart3,
  Trophy,
  ClipboardList,
  Award,
  Info,
  Activity,
  CalendarDays,
  MessageSquare,
  Star,
  ListChecks,
  FolderCog,
  KeyRound,
} from "lucide-react";
import { ABLabsSignature } from "./ABLabsSignature";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageErrorBoundary } from "@/components/PageErrorBoundary";
import logo from "@/assets/bsc-logo.png";
import { canAccess } from "@/lib/access";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/desempenho", label: "Desempenho", icon: Activity },
  { to: "/qts", label: "Quadro Semanal (QTS)", icon: CalendarDays },
  { to: "/recados", label: "Recados", icon: MessageSquare },
  { to: "/nova-relacao", label: "Nova Relação", icon: FilePlus2 },
  { to: "/historico", label: "Jogos e Relações", icon: History },
  { to: "/avaliacoes", label: "Avaliações", icon: Star },
  { to: "/atletas", label: "Atletas", icon: Users },
  { to: "/estatisticas", label: "Estatísticas", icon: BarChart3 },
  { to: "/destaques", label: "Destaques", icon: Award },
  { to: "/competicoes", label: "Competições", icon: Trophy },
  { to: "/comissao-tecnica", label: "Comissão Técnica", icon: ClipboardList },
  { to: "/criterios", label: "Critérios", icon: ListChecks },
  { to: "/cadastros", label: "Cadastros do QTS", icon: FolderCog },
  { to: "/usuarios", label: "Usuários", icon: UserCog },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
  { to: "/minha-conta", label: "Trocar senha", icon: KeyRound },
  { to: "/sobre", label: "Sobre o Sistema", icon: Info },
];

const ROLE_LABEL = { admin: "Coordenação", coach: "Professor", guardian: "Responsável" };

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  const items = NAV.filter((n) => profile && canAccess(profile.role, n.to)).map((n) =>
    n.to === "/desempenho" && profile?.role === "guardian" ? { ...n, label: "Meus atletas" } : n,
  );

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col bg-sidebar text-sidebar-foreground transition-transform lg:sticky lg:top-0 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-3 px-5 py-5">
          <img src={logo} alt="Boavista SC SAF" className="h-12 w-12 object-contain filter drop-shadow-sm" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold">BOAVISTA BASE</p>
            <p className="text-xs text-sidebar-foreground/70">Boavista SC SAF</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {items.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="px-2 pb-2 text-xs">
            <p className="font-semibold">{profile?.full_name}</p>
            <p className="text-sidebar-foreground/60">
              {profile && ROLE_LABEL[profile.role]}
              {profile?.role === "coach" && ` · ${profile.categories.join(", ")}`}
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={handleSignOut}
            className="w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
          <div className="mt-4 flex justify-end px-2">
            <ABLabsSignature variant="developed" theme="dark" opacity={0.5} className="scale-75 origin-right" />
          </div>
        </div>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="font-bold text-primary">Boavista SC SAF</span>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <PageErrorBoundary resetKey={pathname}>{children}</PageErrorBoundary>
        </main>
      </div>
    </div>
  );
}
