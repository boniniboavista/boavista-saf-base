import { forwardRef } from "react";
import logoPreto from "@/assets/ab-labs/logo-preto.png";
import logoBranco from "@/assets/ab-labs/logo-branco.png";
import { cn } from "@/lib/utils";

interface Props {
  variant?: "text" | "powered" | "developed" | "simple";
  theme?: "light" | "dark";
  className?: string;
  opacity?: number;
}

/** theme="dark" é para fundo escuro (logo branca). */
export const ABLabsSignature = forwardRef<HTMLDivElement, Props>(
  ({ variant = "text", theme = "light", className, opacity = 0.6 }, ref) => (
    <div ref={ref} className={cn("flex items-center gap-2 text-xs font-semibold", className)} style={{ opacity }}>
      {variant !== "text" && <span>{variant === "powered" ? "Powered by" : "Desenvolvido por"}</span>}
      <img src={theme === "dark" ? logoBranco : logoPreto} alt="AB Labs" className="h-5 w-auto" />
    </div>
  ),
);
ABLabsSignature.displayName = "ABLabsSignature";
