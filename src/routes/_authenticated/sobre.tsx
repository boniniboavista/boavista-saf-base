import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { ABLabsSignature } from "@/components/ABLabsSignature";
import logo from "@/assets/bsc-logo.png";

export const Route = createFileRoute("/_authenticated/sobre")({
  component: SobrePage,
});

function SobrePage() {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <Card className="overflow-hidden border-none shadow-xl bg-linear-to-br from-white to-gray-50">
        <CardContent className="p-12 flex flex-col items-center text-center space-y-8">
          <div className="h-32 w-32 rounded-2xl bg-white p-4 shadow-lg border border-gray-100">
            <img src={logo} alt="Boavista SC SAF" className="h-full w-full object-contain" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight text-bsc-dark">
              SISTEMA DE GERENCIAMENTO DE EQUIPES
            </h1>
            <p className="text-sm font-bold text-bsc-green tracking-widest uppercase">
              Boavista SC SAF
            </p>
          </div>

          <div className="w-full h-px bg-linear-to-r from-transparent via-gray-200 to-transparent" />

          <div className="space-y-6">
            <div className="space-y-1">
              <p className="text-sm font-medium text-gray-500">Versão</p>
              <p className="text-xl font-bold text-gray-900">1.0.0</p>
            </div>
            
            <div className="space-y-1">
              <p className="text-sm font-medium text-gray-500">Data da Versão</p>
              <p className="text-lg font-bold text-gray-900">03 de Agosto de 2026</p>
            </div>

            <div className="space-y-3 pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Desenvolvido por</p>
              <div className="flex justify-center">
                <ABLabsSignature variant="developed" opacity={1} className="scale-125" />
              </div>
            </div>
          </div>

          <div className="pt-8 text-gray-400 text-[10px] font-medium uppercase tracking-widest">
            © 2026 Boavista SC SAF. Todos os direitos reservados.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
