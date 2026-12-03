// Área de programação: blocos (Blockly do PSEUDO) ou texto (CodeMirror do PSEUDO).
// Os editores são carregados só quando o aluno abre cada um, para a primeira tela
// abrir rápido no celular. O código em texto é sempre a "fonte da verdade".

import { blocosDasExtensoes } from "./extensao";

declare global {
  interface Window { Pseudo: any; PseudoEditor: any; PseudoBlocos: any }
}

const BASE = import.meta.env.BASE_URL;
const carregados = new Map<string, Promise<void>>();

export function carregarScript(nome: string): Promise<void> {
  if (!carregados.has(nome)) {
    carregados.set(nome, new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = `${BASE}pseudo/${nome}`;
      s.onload = () => ok();
      s.onerror = () => { carregados.delete(nome); erro(new Error(`Não consegui carregar ${nome}. Verifique a internet e tente de novo.`)); };
      document.head.appendChild(s);
    }));
  }
  return carregados.get(nome)!;
}

/** Carrega o motor do PSEUDO e guarda a referência (o editor de texto traz outra cópia). */
export async function carregarMotor() {
  await carregarScript("pseudo.js");
  return window.Pseudo;
}

export interface OpcoesProgramacao {
  areaBlocos: HTMLElement;
  areaTexto: HTMLElement;
  extensoes: any[];
  codigo: string;
  aoMudar(codigo: string): void;
  aviso(texto: string, tipo?: "erro" | "ok"): void;
}

export class Programacao {
  modo: "blocos" | "texto" = "blocos";
  private codigo: string;
  private texto: any = null;
  private blocos: any = null;
  private carregando = false;
  private ignorar = false;

  constructor(private o: OpcoesProgramacao) {
    this.codigo = o.codigo;
  }

  get valor() { return this.codigo; }

  /** Troca o programa inteiro (exemplo, projeto aberto). */
  definir(codigo: string) {
    this.codigo = codigo;
    this.ignorar = true;
    try {
      if (this.texto) this.texto.setValue(codigo);
      if (this.blocos && this.modo === "blocos") {
        const r = this.blocos.setCode(codigo);
        if (!r.ok) { this.o.aviso("Esse programa tem um erro e não virou blocos. Abri no modo texto."); void this.mostrar("texto"); }
      }
    } finally { this.ignorar = false; }
    this.o.aoMudar(codigo);
  }

  async mostrar(modo: "blocos" | "texto"): Promise<void> {
    if (this.carregando) return;
    // antes de trocar, pega o código do editor atual
    this.sincronizarDoAtual();
    if (modo === "blocos") {
      this.carregando = true;
      try {
        if (!this.blocos) {
          this.o.areaBlocos.dataset.carregando = "1";
          await carregarScript("pseudo-blocos.js");
          this.criarBlocos();
          delete this.o.areaBlocos.dataset.carregando;
        }
        const r = this.blocos.setCode(this.codigo);
        if (!r.ok) {
          const d = r.diagnostics?.[0];
          this.o.aviso(`O código tem um erro e não pode virar blocos${d ? ` (linha ${d.range.start.line})` : ""}. Corrija no modo texto.`, "erro");
          this.carregando = false;
          return this.mostrar("texto");
        }
      } catch (e: any) {
        this.o.aviso(e.message, "erro");
        this.carregando = false;
        return;
      }
      this.carregando = false;
      this.modo = "blocos";
      this.o.areaBlocos.hidden = false;
      this.o.areaTexto.hidden = true;
      requestAnimationFrame(() => this.blocos?.resize());
    } else {
      this.carregando = true;
      try {
        if (!this.texto) {
          const motor = window.Pseudo;
          await carregarScript("pseudo-editor.js");
          if (motor) window.Pseudo = motor; // mantém o motor que roda o robô
          this.texto = window.PseudoEditor.create(this.o.areaTexto, {
            doc: this.codigo, lang: "pt", extensions: this.o.extensoes,
            onChange: (c: string) => { if (!this.ignorar && this.modo === "texto") { this.codigo = c; this.o.aoMudar(c); } },
          });
        } else {
          this.ignorar = true;
          if (this.texto.getValue() !== this.codigo) this.texto.setValue(this.codigo);
          this.ignorar = false;
        }
      } catch (e: any) {
        this.o.aviso(e.message, "erro");
        this.carregando = false;
        return;
      }
      this.carregando = false;
      this.modo = "texto";
      this.o.areaTexto.hidden = false;
      this.o.areaBlocos.hidden = true;
    }
  }

  /** Pega o código do editor que está aberto. */
  sincronizarDoAtual() {
    if (this.modo === "blocos" && this.blocos && !this.o.areaBlocos.hidden) {
      const r = this.blocos.getCode();
      if (r.code !== undefined && r.code !== this.codigo) { this.codigo = r.code; this.o.aoMudar(r.code); }
    } else if (this.modo === "texto" && this.texto) {
      const c = this.texto.getValue();
      if (c !== this.codigo) { this.codigo = c; this.o.aoMudar(c); }
    }
    return this.codigo;
  }

  redimensionar() { this.blocos?.resize(); }

  fecharPaleta() { this.blocos?.fecharPaleta?.(); }

  desfazer() { if (this.modo === "blocos") this.blocos?.undo(); else window.PseudoEditor && this.texto?.view && document.execCommand("undo"); }
  refazer() { if (this.modo === "blocos") this.blocos?.redo(); }
  zoom(d: number) { this.blocos?.zoom(d); }

  marcarLinha(r: { from: number; to: number } | null) { this.texto?.markRunning?.(r); }

  private criarBlocos() {
    const PB = window.PseudoBlocos;
    const grupos = blocosDasExtensoes(this.o.extensoes);
    const idsNossos = grupos.flatMap((g) => g.funcoes.map((f: any) => f.id));
    const eventosNossos = grupos.flatMap((g) => g.eventos);
    const toque = matchMedia("(pointer: coarse)").matches;
    this.blocos = PB.createBlocksEditor(this.o.areaBlocos, {
      lang: "pt",
      dark: true,
      extensions: this.o.extensoes,
      onChange: () => {
        if (this.ignorar || this.modo !== "blocos") return;
        const r = this.blocos.getCode();
        this.codigo = r.code;
        this.o.aoMudar(r.code);
      },
      injecao: toque ? { zoom: { controls: false, wheel: false, startScale: 0.62, maxScale: 1.6, minScale: 0.35, scaleSpeed: 1.15, pinch: true } } : {},
      toolbox: (reg: any, lang: string) => {
        const padrao = PB.criarToolbox(reg, lang, [], {
          funcoes: idsNossos,
          eventos: ["clicked", "clone", "loudness_above", "key", ...eventosNossos],
          blocos: [],
        });
        const nossas = grupos.map((g) => ({
          kind: "category",
          name: g.nome,
          categorystyle: g.estilo,
          contents: [
            ...g.eventos.map((ev: string) => ({ kind: "block", type: "pz_when", fields: { EVENTO: ev } })),
            ...g.funcoes.map((f: any) => blocoChamada(f)),
          ],
        }));
        // categorias do robô primeiro, depois as do PSEUDO (eventos, controle, operadores...)
        return { kind: "categoryToolbox", contents: [...nossas, ...padrao.contents] };
      },
    });
  }
}

function blocoChamada(f: { id: string; params: any[]; devolve: boolean }) {
  const inputs: Record<string, any> = {};
  f.params.forEach((p: any, i: number) => {
    if (p.type === "string") inputs["A" + i] = { block: { type: "pz_str", fields: { TEXTO: String(p.default ?? "") } } };
    else if (p.type === "number") inputs["A" + i] = { block: { type: "pz_num", fields: { NUM: String(p.default ?? 0) } } };
    else inputs["A" + i] = { block: { type: "pz_str", fields: { TEXTO: "Olá!" } } };
  });
  return { kind: "block", type: f.devolve ? "pz_call" : "pz_callS", extraState: { fn: "", id: f.id, n: f.params.length }, inputs };
}
