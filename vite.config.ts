// Configuração do Vite. "base" precisa ser o nome do repositório no GitHub Pages.
// O plugin "listaArquivos" escreve dist/arquivos.json, usado pelo service worker
// para guardar tudo e funcionar sem internet.
import { defineConfig, type Plugin } from "vite";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

function listaArquivos(): Plugin {
  return {
    name: "lista-arquivos",
    apply: "build",
    closeBundle() {
      const raiz = "dist";
      const todos: string[] = [];
      const andar = (d: string) => {
        for (const n of readdirSync(d)) {
          const c = join(d, n);
          if (statSync(c).isDirectory()) andar(c);
          else if (!n.endsWith(".map") && n !== "sw.js" && n !== "arquivos.json") todos.push(relative(raiz, c).split("\\").join("/"));
        }
      };
      andar(raiz);
      writeFileSync(join(raiz, "arquivos.json"), JSON.stringify({ versao: Date.now(), arquivos: ["./", ...todos] }));
    },
  };
}

export default defineConfig({
  base: process.env.BASE ?? "/simulador-resgate-gabutron/",
  plugins: [listaArquivos()],
  build: { target: "es2020", chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
  server: { host: true },
});
