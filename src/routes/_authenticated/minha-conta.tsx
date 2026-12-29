import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { changeMyPassword } from "@/lib/api.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/minha-conta")({ component: AccountPage });

function AccountPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  return (
    <form
      className="mx-auto max-w-sm space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (next.length < 8) return toast.error("A nova senha precisa ter ao menos 8 caracteres.");
        try {
          await changeMyPassword({ data: { current, next } });
          toast.success("Senha alterada");
          setCurrent("");
          setNext("");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Erro");
        }
      }}
    >
      <h1 className="text-2xl font-extrabold">Trocar senha</h1>
      <div><Label>Senha atual</Label><Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
      <div><Label>Nova senha</Label><Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></div>
      <Button type="submit">Salvar</Button>
    </form>
  );
}
