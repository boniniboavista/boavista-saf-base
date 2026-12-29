import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  // Em desenvolvimento, carrega DATABASE_URL do .env.local para o servidor.
  Object.assign(process.env, loadEnv(mode, process.cwd(), "DATABASE_"));
  return {
    plugins: [tsconfigPaths(), tailwindcss(), tanstackStart({ server: { entry: "server" } }), nitro(), viteReact()],
  };
});
