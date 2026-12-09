import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
/** Copia pwa/sw.js para o build com a versão desta compilação (o navegador só troca o service worker quando o arquivo muda). */
const serviceWorker = { name: "service-worker-versionado", apply: "build" as const, closeBundle() {
  const saida = join(process.cwd(), "dist");
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, "sw.js"), readFileSync("pwa/sw.js", "utf8").replace("__VERSAO__", new Date().toISOString().replace(/\D/g, "")));
} };
// Os testes de banco criam um Postgres em memória (PGlite) por arquivo; em máquinas lentas ou em paralelo 10 s não bastam.
export default defineConfig(({ mode }) => ({ plugins: [react(), ...(mode === "preview-demo" ? [] : [serviceWorker]), ...(mode === "preview-demo" ? [{
  name: "preview-sem-imagens-remotas-v1",
  enforce: "pre" as const,
  load(id: string) {
    if (id.replace(/\\/g, "/").endsWith("/src/catalogue/data/imagens-v1.json")) {
      return JSON.stringify({ base: "", itens: {}, monstros: {} });
    }
  },
}] : [])], base: mode === "preview-demo" ? "/" : "/compendio-5e/", define: {
  __PREVIEW_DEMO__: JSON.stringify(mode === "preview-demo"),
  // No preview, as credenciais são apagadas na compilação (mesmo que exista .env ou variável no ambiente): o artefato não pode levar nada do banco oficial.
  ...(mode === "preview-demo" ? { "import.meta.env.VITE_SUPABASE_URL": '""', "import.meta.env.VITE_SUPABASE_ANON_KEY": '""', "import.meta.env.VITE_COMBATE_REMOTO": '""' } : {}),
}, test: { exclude: [...configDefaults.exclude, "e2e/**", "scripts/alpha/**"], hookTimeout: 90000, testTimeout: 60000, setupFiles: ["./vitest.setup.ts"] } }));
