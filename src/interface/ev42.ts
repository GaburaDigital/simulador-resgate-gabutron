// Tela da placa EV42 com o GabuTRON: o "sistema operacional" da placa, uma versão do
// MetalgabuTRON que aparece como cabeça em ASCII e comenta o que acontece (com humor).

import type { PlacaEV42 } from "../programacao/extensao";
import type { Som } from "../nucleo/som";

const LARG = 22; // caracteres por linha
const LINHAS = 8;

const OLHOS: Record<string, [string, string]> = {
  feliz: ["^", "^"], neutro: ["o", "o"], bravo: [">", "<"], tonto: ["@", "@"], triste: [";", ";"],
  surpreso: ["O", "O"], pensativo: ["-", "o"], dormindo: ["-", "-"], empolgado: ["*", "*"], piscando: ["^", "-"],
};
const BOCA: Record<string, string> = {
  feliz: "\\___/", neutro: "_____", bravo: "/^^^\\", tonto: "~~~~~", triste: "/---\\",
  surpreso: "  O  ", pensativo: "  ~  ", dormindo: " zZz ", empolgado: "\\___/", piscando: "\\___/",
};

export function rostoAscii(humor: string): string[] {
  const h = OLHOS[humor] ? humor : "neutro";
  const [e, d] = OLHOS[h];
  return [
    "       o",
    "       |",
    "  .---------.",
    `  | [${e}] [${d}] |`,
    `  |  ${BOCA[h]}  |`,
    "  '--,---,--'",
  ];
}

const FALAS: Record<string, string[]> = {
  ligar: ["GabuTRON v4.2 online!", "Bip bop. Pronto pra resgatar!", "EV42 carregada. Pilhas: sim. Café: não."],
  rodar: ["Rodando! Segura o robô...", "Lá vamos nós!", "Executando com 42% de confiança.", "Partiu missão!"],
  batida: ["Ai! Quem botou isso aqui?", "Bati. Mas foi com estilo.", "Obstáculo detectado... na cara.", "Doeu no meu tubo!"],
  queda: ["Aaaaaa... *puf*", "Gravidade 1 x 0 Robô.", "Isso não estava no manual!", "Caí. Voltando pro início..."],
  erro: ["Bug! Até eu, um monitor de tubo, vi.", "Erro no código. Não fui eu!", "Hmm... algo não fecha aí."],
  certo: ["Vítima salva! x1,3", "Resgate perfeito!", "Mais uma salva. Herói!"],
  trocado: ["Área trocada... vale x1,1", "Salvou, mas na cor errada."],
  fim: ["Programa terminou. zZz", "Fim! Posso dormir agora?"],
  parado: ["Parado! Eu precisava de uma pausa.", "Ok, freio de mão puxado."],
  pronto: ["Aperte Rodar quando quiser.", "Monte, programe e rode!"],
};
const HUMOR: Record<string, string> = {
  ligar: "feliz", rodar: "empolgado", batida: "tonto", queda: "surpreso", erro: "bravo",
  certo: "feliz", trocado: "pensativo", fim: "dormindo", parado: "neutro", pronto: "piscando",
};

export class TelaEV42 implements PlacaEV42 {
  private linhas: string[] = [];
  private modoPrograma = false;
  private humor = "feliz";
  private fala = "";
  private sorteio = 0;
  ledCor = "verde";

  constructor(private tela: HTMLElement, private ledEl: HTMLElement, private som: Som) {
    this.gabutron("ligar");
  }

  /** Mostra o rosto do GabuTRON com uma fala para a situação. */
  gabutron(situacao: string, extra?: string) {
    const lista = FALAS[situacao] ?? [situacao];
    this.fala = extra ?? lista[this.sorteio++ % lista.length];
    this.humor = HUMOR[situacao] ?? "neutro";
    this.modoPrograma = false;
    this.desenhar();
  }

  /** Volta a tela para o programa do aluno (usado ao rodar). */
  reiniciar() {
    this.linhas = [];
    this.modoPrograma = false;
    this.led("verde");
  }

  escrever(texto: string) {
    for (const parte of String(texto).split("\n")) this.linhas.push(parte);
    while (this.linhas.length > LINHAS) this.linhas.shift();
    this.modoPrograma = true;
    this.desenhar();
  }

  linha(n: number, texto: string) {
    const i = Math.max(1, Math.min(LINHAS, n)) - 1;
    while (this.linhas.length < LINHAS) this.linhas.push("");
    this.linhas[i] = String(texto);
    this.modoPrograma = true;
    this.desenhar();
  }

  limpar() { this.linhas = []; this.modoPrograma = true; this.desenhar(); }

  rosto(humor: string) {
    this.humor = humor.toLowerCase();
    this.fala = "";
    this.modoPrograma = false;
    this.desenhar();
  }

  led(cor: string) {
    this.ledCor = cor;
    this.ledEl.dataset.cor = cor;
  }

  bipe() { this.som.bipe(); }
  nota(f: number, d: number) { this.som.nota(f, d); }

  private desenhar() {
    let texto: string;
    if (this.modoPrograma) {
      texto = Array.from({ length: LINHAS }, (_, i) => cortar(this.linhas[i] ?? "")).join("\n");
    } else {
      const rosto = rostoAscii(this.humor);
      const fala = quebrar(this.fala, LARG);
      texto = [...rosto, ...fala].slice(0, LINHAS + 2).join("\n");
    }
    this.tela.textContent = texto;
  }
}

function cortar(s: string) { return s.length > LARG ? s.slice(0, LARG - 1) + "…" : s; }

function quebrar(s: string, w: number): string[] {
  const out: string[] = [];
  let atual = "";
  for (const p of s.split(" ")) {
    if ((atual + " " + p).trim().length > w) { out.push(atual); atual = p; }
    else atual = (atual + " " + p).trim();
  }
  if (atual) out.push(atual);
  return out;
}
