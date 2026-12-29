import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Lock, ShieldCheck } from "lucide-react";
import logo from "@/assets/bsc-logo.png";
import { ABLabsSignature } from "@/components/ABLabsSignature";

export const Route = createFileRoute("/auth")({
  ssr: false,
  component: AuthPage,
});

function AuthPage() {
  const { session, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/dashboard", replace: true });
  }, [loading, session, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signIn(username, password);
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao entrar");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center relative overflow-hidden px-4 sm:px-6">
      {/* BACKGROUND - INSTITUTIONAL GREEN GRADIENT WITH TEXTURES */}
      <div className="absolute inset-0 z-0 bg-linear-to-br from-bsc-dark via-[#085A1D] to-bsc-green" />
      
      {/* PITCH LINES / TEXTURE OVERLAY */}
      <div className="absolute inset-0 z-0 opacity-[0.07] mix-blend-overlay pointer-events-none">
        <div className="absolute inset-0 border-[1.5px] border-white/30 rounded-full scale-[1.5] -translate-y-1/2" />
        <div className="absolute top-1/2 left-0 w-full h-px bg-white/30" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,black_70%)] opacity-40" />
      </div>

      {/* FLOATING PARTICLES */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <div 
            key={i} 
            className="absolute rounded-full bg-white/10 blur-xl animate-pulse"
            style={{
              width: `${Math.random() * 200 + 100}px`,
              height: `${Math.random() * 200 + 100}px`,
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${i * 1.5}s`,
              animationDuration: `${Math.random() * 5 + 5}s`
            }}
          />
        ))}
      </div>

      {/* LOGIN CARD */}
      <div className="relative z-10 w-full max-w-[460px] animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out">
        <div className="overflow-hidden rounded-[24px] bg-white/90 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/20">
          
          {/* CARD HEADER */}
          <div className="p-8 pb-4 text-center">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-white p-3 shadow-xl animate-in zoom-in-50 duration-500 delay-100 fill-mode-both">
              <img src={logo} alt="Boavista SC SAF" className="h-full w-full object-contain" />
            </div>
            
            <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-500 delay-200 fill-mode-both">
              <h1 className="text-xl font-black tracking-tighter text-bsc-dark uppercase leading-tight sm:text-2xl drop-shadow-sm">
                SISTEMA DE GERENCIAMENTO DE EQUIPES
              </h1>
              <div className="flex items-center justify-center gap-2">
                <span className="h-px w-8 bg-bsc-green/30" />
                <p className="text-sm font-bold text-bsc-green tracking-[0.2em] uppercase">Boavista SC SAF</p>
                <span className="h-px w-8 bg-bsc-green/30" />
              </div>
            </div>
          </div>

          {/* CARD FORM */}
          <div className="p-8 pt-4 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-300 fill-mode-both">
            <form onSubmit={onSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-xs font-bold text-bsc-dark/70 uppercase tracking-widest ml-1">Usuário</Label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-bsc-green/50 transition-colors group-focus-within:text-bsc-green">
                    <User size={18} />
                  </div>
                  <Input
                    id="username"
                    autoCapitalize="none"
                    placeholder="Seu usuário"
                    className="pl-12 h-14 rounded-xl border-bsc-green/20 bg-white/50 focus-visible:ring-bsc-green/20 focus-visible:border-bsc-green shadow-xs transition-all placeholder:text-gray-400"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-xs font-bold text-bsc-dark/70 uppercase tracking-widest ml-1">Senha</Label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-bsc-green/50 transition-colors group-focus-within:text-bsc-green">
                    <Lock size={18} />
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    className="pl-12 h-14 rounded-xl border-bsc-green/20 bg-white/50 focus-visible:ring-bsc-green/20 focus-visible:border-bsc-green shadow-xs transition-all placeholder:text-gray-400"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              
              <Button 
                type="submit" 
                className="group relative w-full h-14 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 active:scale-[0.98] bg-bsc-dark hover:bg-bsc-green shadow-lg hover:shadow-bsc-green/20 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-400 fill-mode-both"
                disabled={submitting}
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {submitting ? "Autenticando..." : "Entrar no Sistema"}
                  {!submitting && <ShieldCheck className="w-5 h-5 transition-transform group-hover:translate-x-1" />}
                </span>
              </Button>
            </form>
          </div>
        </div>
        
        {/* FOOTER INFO */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 px-2 opacity-60 animate-in fade-in duration-700 delay-500 fill-mode-both">
          <div className="flex flex-col items-center sm:items-start">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Sistema Oficial Boavista SC SAF</p>
            <p className="text-[9px] font-bold text-white/80">VERSÃO 1.0.0</p>
          </div>
          <ABLabsSignature variant="powered" theme="dark" opacity={0.8} className="text-white grayscale hover:grayscale-0 transition-all cursor-default" />
        </div>
      </div>
    </div>
  );
}
