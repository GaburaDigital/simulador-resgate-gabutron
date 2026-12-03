// Projeto do aluno: robô + programa + pista + configurações.
// Fica guardado só no aparelho (localStorage) e pode ser baixado/aberto como arquivo.

import type { Projeto } from "../tipos";
import { roboPadrao } from "../montagem/pecas";
import { pistaPorId } from "../pista/pistas_prontas";
import { PROGRAMA_VAZIO } from "../programacao/exemplos";

const CHAVE = "simulador-gabutron:projeto:v2";

export function projetoNovo(): Projeto {
  return {
    versao_formato: 1,
    app: "simulador-gabutron",
    aluno: "",
    observacoes: "",
    robo: roboPadrao(),
    programa: PROGRAMA_VAZIO,
    editor: "blocos",
    arena: pistaPorId("oval"),
    config: { modo: "ideal", indicadores: true, som: true },
    salvoEm: new Date().toISOString(),
  };
}

export function carregarLocal(): Projeto {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) return validar(JSON.parse(t));
  } catch { /* projeto estragado: começa um novo */ }
  return projetoNovo();
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function salvarLocal(p: Projeto) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { p.salvoEm = new Date().toISOString(); localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* cheio ou bloqueado */ }
  }, 400);
}

export function validar(d: any): Projeto {
  if (!d || d.app !== "simulador-gabutron" || !d.robo || !d.arena) throw new Error("Esse arquivo não é um projeto do Simulador GabuTRON.");
  const base = projetoNovo();
  return {
    ...base, ...d,
    config: { ...base.config, ...(d.config ?? {}) },
    robo: { ...base.robo, ...d.robo, pecas: Array.isArray(d.robo.pecas) ? d.robo.pecas : [], rodas: Array.isArray(d.robo.rodas) ? d.robo.rodas : base.robo.rodas },
  };
}

export function nomeArquivo(p: Projeto, ext: string) {
  const agora = new Date();
  const data = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}_${String(agora.getHours()).padStart(2, "0")}h${String(agora.getMinutes()).padStart(2, "0")}`;
  const aluno = (p.aluno || "aluno").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "aluno";
  return `gabutron_${aluno}_${data}.${ext}`;
}

export function baixar(nome: string, conteudo: string | Blob, tipo = "application/json") {
  const blob = typeof conteudo === "string" ? new Blob([conteudo], { type: tipo }) : conteudo;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function abrirArquivo(): Promise<Projeto> {
  return new Promise((ok, erro) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,.gabutron,application/json";
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try { ok(validar(JSON.parse(await f.text()))); } catch (e: any) { erro(new Error(e?.message?.startsWith("Esse") ? e.message : "Não consegui ler esse arquivo.")); }
    };
    inp.click();
  });
}
