// Desenha o chão da arena numa imagem (canvas) e permite ler a cor de qualquer ponto.
// A mesma imagem vira a textura do chão em 3D e é o que os sensores de cor "enxergam":
// o que o aluno vê é exatamente o que o robô lê.

import { TAM, type Arena, type CorChao, type ObjetoArena } from "../tipos";
import { COR_LARANJA, COR_PRATA, COR_VERDE, COR_VERMELHA, COR_LINHA, DEF } from "./ladrilhos";

export const ESC = 4; // pixels por cm na imagem do chão

export const CORES_CHAO: Record<CorChao, string> = {
  preto: COR_LINHA,
  verde: COR_VERDE,
  vermelho: COR_VERMELHA,
  prata: COR_PRATA,
  azul: "#2463d6",
  amarelo: "#f2c418",
  branco: "#f4f3ee",
  laranja: COR_LARANJA,
};

type Sala = Extract<ObjetoArena, { tipo: "sala" }>;

/** Paleta para reconhecer a cor lida (o que o sensor de cor responde). */
const PALETA: { nome: string; rgb: [number, number, number] }[] = [
  { nome: "preto", rgb: [20, 20, 20] },
  { nome: "branco", rgb: [244, 243, 238] },
  { nome: "verde", rgb: [31, 157, 58] },
  { nome: "vermelho", rgb: [212, 42, 42] },
  { nome: "azul", rgb: [36, 99, 214] },
  { nome: "amarelo", rgb: [242, 196, 24] },
  { nome: "prata", rgb: [207, 213, 220] },
  { nome: "laranja", rgb: [240, 138, 36] },
];

export function classificarCor(r: number, g: number, b: number, a = 255): string {
  if (a < 128) return "nenhuma";
  let melhor = "nenhuma", dist = Infinity;
  for (const p of PALETA) {
    const d = (r - p.rgb[0]) ** 2 + (g - p.rgb[1]) ** 2 + (b - p.rgb[2]) ** 2;
    if (d < dist) { dist = d; melhor = p.nome; }
  }
  return melhor;
}

export class Piso {
  canvas: HTMLCanvasElement;
  private dados: Uint8ClampedArray | null = null;
  largura = 0;
  altura = 0;

  constructor() {
    this.canvas = document.createElement("canvas");
  }

  desenhar(arena: Arena) {
    const W = arena.colunas * TAM, H = arena.linhas * TAM;
    this.largura = W; this.altura = H;
    this.canvas.width = Math.round(W * ESC);
    this.canvas.height = Math.round(H * ESC);
    const c = this.canvas.getContext("2d", { willReadFrequently: true })!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(ESC, 0, 0, ESC, 0, 0);

    arena.ladrilhos.forEach((l, i) => {
      if (!l) return;
      const x = (i % arena.colunas) * TAM, y = Math.floor(i / arena.colunas) * TAM;
      c.fillStyle = CORES_CHAO.branco;
      c.fillRect(x, y, TAM, TAM);
      // marcação a lápis entre ladrilhos
      c.strokeStyle = "rgba(120,120,120,0.35)";
      c.lineWidth = 0.15;
      c.strokeRect(x + 0.1, y + 0.1, TAM - 0.2, TAM - 0.2);
      const def = DEF.get(l.t);
      if (!def) return;
      c.save();
      c.translate(x + TAM / 2, y + TAM / 2);
      c.rotate((l.r * Math.PI) / 2);
      c.translate(-TAM / 2, -TAM / 2);
      c.beginPath(); c.rect(0, 0, TAM, TAM); c.clip();
      def.desenhar(c);
      c.restore();
    });

    for (const o of arena.objetos) if (o.tipo === "sala") desenharSala(c, o);

    for (const t of arena.tracos) {
      c.strokeStyle = CORES_CHAO[t.cor] ?? COR_LINHA;
      c.fillStyle = c.strokeStyle;
      c.lineWidth = t.largura;
      c.lineCap = "round";
      c.lineJoin = "round";
      if (t.pontos.length === 1) {
        c.beginPath(); c.arc(t.pontos[0][0], t.pontos[0][1], t.largura / 2, 0, Math.PI * 2); c.fill();
        continue;
      }
      c.beginPath();
      c.moveTo(t.pontos[0][0], t.pontos[0][1]);
      for (const p of t.pontos.slice(1)) c.lineTo(p[0], p[1]);
      c.stroke();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.dados = c.getImageData(0, 0, this.canvas.width, this.canvas.height).data;
  }

  /** Cor RGBA do chão no ponto (cm). Fora da imagem: transparente. */
  pixel(x: number, y: number): [number, number, number, number] {
    const px = Math.floor(x * ESC), py = Math.floor(y * ESC);
    if (!this.dados || px < 0 || py < 0 || px >= this.canvas.width || py >= this.canvas.height) return [0, 0, 0, 0];
    const i = (py * this.canvas.width + px) * 4;
    const d = this.dados;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  }

  /** Pontos de uma pequena mancha circular (o "olho" do sensor). */
  amostras(x: number, y: number, raio: number): [number, number, number, number][] {
    const pontos: [number, number][] = [[0, 0], [raio, 0], [-raio, 0], [0, raio], [0, -raio], [raio * 0.7, raio * 0.7], [-raio * 0.7, -raio * 0.7], [raio * 0.7, -raio * 0.7], [-raio * 0.7, raio * 0.7]];
    return pontos.map(([dx, dy]) => this.pixel(x + dx, y + dy));
  }

  /** Média de uma pequena mancha circular (o "olho" do sensor). */
  mancha(x: number, y: number, raio: number): [number, number, number, number] {
    const pontos: [number, number][] = [[0, 0], [raio, 0], [-raio, 0], [0, raio], [0, -raio], [raio * 0.7, raio * 0.7], [-raio * 0.7, -raio * 0.7], [raio * 0.7, -raio * 0.7], [-raio * 0.7, raio * 0.7]];
    let r = 0, g = 0, b = 0, a = 0;
    for (const [dx, dy] of pontos) {
      const p = this.pixel(x + dx, y + dy);
      r += p[0]; g += p[1]; b += p[2]; a += p[3];
    }
    const n = pontos.length;
    return [r / n, g / n, b / n, a / n];
  }
}

/** Cantos e lados da sala para desenhar e para as paredes. */
export function desenharSala(c: CanvasRenderingContext2D, s: Sala) {
  c.fillStyle = CORES_CHAO.branco;
  c.fillRect(s.x, s.y, s.w, s.h);
  // áreas de resgate: triângulos retângulos de 30 cm nos cantos
  for (const a of s.areas) {
    const [cx, cy, sx, sy] = cantoSala(s, a.canto);
    c.fillStyle = a.cor === "verde" ? COR_VERDE : COR_VERMELHA;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + sx * 30, cy);
    c.lineTo(cx, cy + sy * 30);
    c.closePath();
    c.fill();
  }
  fita(c, s, s.entrada, COR_PRATA);
  if (s.saida) fita(c, s, s.saida, COR_LINHA);
}

/** Canto (x, y) e para onde o triângulo cresce (sx, sy). */
export function cantoSala(s: Sala, canto: string): [number, number, number, number] {
  switch (canto) {
    case "ce": return [s.x, s.y, 1, 1];
    case "cd": return [s.x + s.w, s.y, -1, 1];
    case "be": return [s.x, s.y + s.h, 1, -1];
    default: return [s.x + s.w, s.y + s.h, -1, -1];
  }
}

function fita(c: CanvasRenderingContext2D, s: Sala, p: Sala["entrada"], cor: string) {
  c.fillStyle = cor;
  const L = 25, E = 2.5;
  if (p.lado === "cima") c.fillRect(s.x + p.pos - L / 2, s.y, L, E);
  else if (p.lado === "baixo") c.fillRect(s.x + p.pos - L / 2, s.y + s.h - E, L, E);
  else if (p.lado === "esquerda") c.fillRect(s.x, s.y + p.pos - L / 2, E, L);
  else c.fillRect(s.x + s.w - E, s.y + p.pos - L / 2, E, L);
}
