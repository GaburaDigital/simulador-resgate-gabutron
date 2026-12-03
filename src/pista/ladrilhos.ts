// Catálogo de ladrilhos de 30 × 30 cm, inspirados nas sugestões de ladrilhos da OBR.
// Cada ladrilho sabe se desenhar no chão (em cm, sem rotação: o robô entra por baixo
// e segue para cima), criar seus objetos (obstáculo, lombadas) e dizer sua altura.

import { ALTURA_NIVEL, TAM, type Ladrilho, type ObjetoArena } from "../tipos";

export const COR_LINHA = "#141414";
export const LARGURA_LINHA = 1.9; // fita isolante: 1 a 2 cm
export const COR_VERDE = "#1f9d3a";
export const COR_VERMELHA = "#d42a2a";
export const COR_PRATA = "#cfd5dc";
export const COR_LARANJA = "#f08a24";

export interface DefLadrilho {
  letra: string;
  nome: string;
  /** Desenha no contexto já posicionado: unidades em cm, (0,0) no canto do ladrilho. */
  desenhar(c: CanvasRenderingContext2D): void;
  /** Objetos que o ladrilho coloca na arena (coordenadas locais, sem rotação). */
  objetos?(): ObjetoArena[];
  relevo?: "rampa" | "gangorra";
}

const M = TAM / 2;

function linha(c: CanvasRenderingContext2D, pts: [number, number][]) {
  c.strokeStyle = COR_LINHA;
  c.lineWidth = LARGURA_LINHA;
  c.lineCap = "butt";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
  c.stroke();
}

function marcador(c: CanvasRenderingContext2D, lado: "esq" | "dir") {
  // 2,5 × 2,5 cm logo antes do cruzamento, colado na linha (região interna da curva)
  const meia = LARGURA_LINHA / 2;
  c.fillStyle = COR_VERDE;
  const x = lado === "dir" ? M + meia + 0.3 : M - meia - 0.3 - 2.5;
  c.fillRect(x, M + meia + 0.3, 2.5, 2.5);
}

const reta = (c: CanvasRenderingContext2D) => linha(c, [[M, 0], [M, TAM]]);

export const LADRILHOS: DefLadrilho[] = [
  { letra: ".", nome: "Liso (branco)", desenhar() {} },
  { letra: "R", nome: "Reta", desenhar: reta },
  {
    letra: "C", nome: "Curva 90°",
    desenhar(c) {
      c.strokeStyle = COR_LINHA; c.lineWidth = LARGURA_LINHA;
      c.beginPath(); c.arc(TAM, TAM, M, Math.PI, Math.PI * 1.5); c.stroke();
    },
  },
  {
    letra: "Q", nome: "Canto reto (90° seco)",
    desenhar(c) { linha(c, [[M, TAM], [M, M], [TAM, M]]); },
  },
  {
    letra: "W", nome: "Ondas",
    desenhar(c) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const y = TAM - (i / 40) * TAM;
        const env = Math.sin((i / 40) * Math.PI); // começa e termina no centro
        pts.push([M + Math.sin((i / 40) * Math.PI * 2) * 7 * env, y]);
      }
      linha(c, pts);
    },
  },
  {
    letra: "Z", nome: "Zigue-zague",
    desenhar(c) { linha(c, [[M, TAM], [M, 25], [6, 19], [24, 11], [M, 5], [M, 0]]); },
  },
  {
    letra: "G", nome: "Gap (falha de 10 cm)",
    desenhar(c) { linha(c, [[M, 0], [M, 10]]); linha(c, [[M, 20], [M, TAM]]); },
  },
  {
    letra: "O", nome: "Obstáculo",
    desenhar: reta,
    objetos: () => [{ tipo: "caixa", x: M, y: M, w: 9, h: 9, ang: 0, altura: 15, cor: "#c2553f" }],
  },
  {
    letra: "L", nome: "Lombadas",
    desenhar: reta,
    objetos: () => [
      { tipo: "lombada", x: M, y: 9, w: 26, h: 3, ang: 0 },
      { tipo: "lombada", x: M, y: 21, w: 26, h: 3, ang: 0 },
    ],
  },
  {
    letra: "T", nome: "T com verde (vira)",
    desenhar(c) { reta(c); linha(c, [[M, M], [TAM, M]]); marcador(c, "dir"); },
  },
  {
    letra: "t", nome: "T sem verde (segue reto)",
    desenhar(c) { reta(c); linha(c, [[M, M], [TAM, M]]); },
  },
  {
    letra: "U", nome: "T com verde à esquerda (vira)",
    desenhar(c) { reta(c); linha(c, [[0, M], [M, M]]); marcador(c, "esq"); },
  },
  {
    letra: "u", nome: "T à esquerda sem verde",
    desenhar(c) { reta(c); linha(c, [[0, M], [M, M]]); },
  },
  {
    letra: "H", nome: "T de frente: verde à esquerda",
    desenhar(c) { linha(c, [[M, TAM], [M, M]]); linha(c, [[0, M], [TAM, M]]); marcador(c, "esq"); },
  },
  {
    letra: "h", nome: "T de frente: verde à direita",
    desenhar(c) { linha(c, [[M, TAM], [M, M]]); linha(c, [[0, M], [TAM, M]]); marcador(c, "dir"); },
  },
  {
    letra: "+", nome: "Cruzamento sem verde",
    desenhar(c) { reta(c); linha(c, [[0, M], [TAM, M]]); },
  },
  {
    letra: "E", nome: "Cruzamento: verde à esquerda",
    desenhar(c) { reta(c); linha(c, [[0, M], [TAM, M]]); marcador(c, "esq"); },
  },
  {
    letra: "D", nome: "Cruzamento: verde à direita",
    desenhar(c) { reta(c); linha(c, [[0, M], [TAM, M]]); marcador(c, "dir"); },
  },
  {
    letra: "B", nome: "Beco sem saída (2 verdes)",
    desenhar(c) { reta(c); linha(c, [[0, M], [TAM, M]]); marcador(c, "esq"); marcador(c, "dir"); },
  },
  { letra: "Y", nome: "Fim de linha", desenhar(c) { linha(c, [[M, TAM], [M, M]]); } },
  { letra: "A", nome: "Rampa (sobe para a frente)", desenhar: reta, relevo: "rampa" },
  { letra: "S", nome: "Gangorra", desenhar: reta, relevo: "gangorra" },
  {
    letra: "I", nome: "Início",
    desenhar(c) {
      c.strokeStyle = "#9aa3ad"; c.lineWidth = 0.4; c.setLineDash([1.5, 1]);
      c.strokeRect(2, 2, TAM - 4, TAM - 4); c.setLineDash([]);
      reta(c);
    },
  },
  {
    letra: "P", nome: "Checkpoint",
    desenhar(c) {
      reta(c);
      c.fillStyle = COR_LARANJA; c.beginPath(); c.arc(4, 4, 1.5, 0, Math.PI * 2); c.fill();
    },
  },
  {
    letra: "F", nome: "Chegada (faixa vermelha)",
    desenhar(c) {
      linha(c, [[M, TAM], [M, M]]);
      c.fillStyle = COR_VERMELHA; c.fillRect(0, M - 1.25, TAM, 2.5);
    },
  },
  {
    letra: "K", nome: "Quadrados de cores",
    desenhar(c) {
      const cores = [COR_VERMELHA, COR_VERDE, "#2463d6", "#f2c418"];
      cores.forEach((cor, i) => { c.fillStyle = cor; c.fillRect(3 + (i % 2) * 14, 3 + Math.floor(i / 2) * 14, 10, 10); });
    },
  },
];

export const DEF = new Map(LADRILHOS.map((d) => [d.letra, d]));

/** Gira um vetor (dx, dy) em r × 90° no sentido horário (y para baixo). */
export function girar(dx: number, dy: number, r: number): [number, number] {
  for (let i = 0; i < ((r % 4) + 4) % 4; i++) [dx, dy] = [-dy, dx];
  return [dx, dy];
}

/** Objetos que os ladrilhos criam, já em coordenadas da arena. */
export function objetosDosLadrilhos(lad: (Ladrilho | null)[], colunas: number): ObjetoArena[] {
  const out: ObjetoArena[] = [];
  lad.forEach((l, i) => {
    if (!l) return;
    const def = DEF.get(l.t);
    if (!def?.objetos) return;
    const cx = (i % colunas) * TAM + M;
    const cy = Math.floor(i / colunas) * TAM + M;
    for (const o of def.objetos()) {
      const [dx, dy] = girar((o as any).x - M, (o as any).y - M, l.r);
      const novo: any = { ...o, x: cx + dx, y: cy + dy };
      if ("ang" in novo) novo.ang = (novo.ang + l.r * 90) % 360;
      out.push(novo);
    }
  });
  return out;
}

/**
 * Altura do piso (cm) num ponto da arena. `gangorras` guarda a inclinação atual de cada
 * gangorra (-1..1 por índice do ladrilho). Fora do piso devolve -Infinity (queda).
 */
export function alturaPiso(lad: (Ladrilho | null)[], colunas: number, linhas: number, x: number, y: number, gangorras: Map<number, number>): number {
  const c = Math.floor(x / TAM), r = Math.floor(y / TAM);
  if (c < 0 || r < 0 || c >= colunas || r >= linhas) return -Infinity;
  const i = r * colunas + c;
  const l = lad[i];
  if (!l) return -Infinity;
  const base = l.n * ALTURA_NIVEL;
  const def = DEF.get(l.t);
  if (!def?.relevo) return base;
  // coordenadas locais sem rotação (o robô entra por baixo, v = 30 embaixo, 0 em cima)
  const [, dv] = girar(x - c * TAM - M, y - r * TAM - M, -l.r);
  const v = dv + M;
  if (def.relevo === "rampa") return base + ((TAM - v) / TAM) * ALTURA_NIVEL;
  // gangorra: inclinação s = +1 (ponta de baixo no chão) ... -1 (ponta de cima no chão)
  const s = gangorras.get(i) ?? 1;
  const alto = ((TAM - v) * (1 + s) / 2 + v * (1 - s) / 2) * Math.tan((20 * Math.PI) / 180);
  return base + alto;
}
