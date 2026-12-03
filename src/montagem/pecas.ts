// Catálogo de peças da EV42: sensores (portas 1 a 8) e atuadores (portas A a H).
// Cada módulo liga na placa com um cabo próprio (tipo RJ45): basta escolher a porta.

import type { DirecaoPeca, Peca, Robo, TipoPeca } from "../tipos";

export interface InfoPeca {
  nome: string;
  /** Nome curto para o painel de leituras. */
  curto?: string;
  grupo: "sensor" | "atuador" | "estrutura";
  cor: string;
  dica: string;
  /** Direção padrão ao colocar. */
  dir: DirecaoPeca;
  /** Direções que fazem sentido para a peça. */
  dirs: DirecaoPeca[];
  /** Tamanho na vista de cima (cm). */
  w: number;
  h: number;
  massa: number; // gramas
  /** Funções do PSEUDO que usam a peça (para a ajuda). */
  uso: string;
}

const LADOS: DirecaoPeca[] = ["frente", "direita", "tras", "esquerda"];

export const INFO_PECA: Record<TipoPeca, InfoPeca> = {
  linha: { curto: "Linha", nome: "Sensor seguidor de linha", grupo: "sensor", cor: "#8fd651", dir: "baixo", dirs: ["baixo"], w: 1.4, h: 3.2, massa: 5,
    dica: "Sensor infravermelho (IR) de seguir linha. Responde verdadeiro quando vê o chão claro (branco ou cor) e falso quando passa sobre o preto. O LED dele acende no claro.",
    uso: "sensor.linha(1)" },
  cor: { curto: "Cor", nome: "Sensor de cor", grupo: "sensor", cor: "#4fd6d0", dir: "baixo", dirs: ["baixo"], w: 2.4, h: 2.4, massa: 15,
    dica: "Olha para o chão e diz a cor (preto, branco, verde, vermelho, prata...) e a luz refletida (0 a 100).",
    uso: 'sensor.cor(1) · sensor.luz(1) · sensor.rgb(1)' },
  ir: { curto: "Refletância", nome: "Sensor de refletância (IR)", grupo: "sensor", cor: "#c9b6ff", dir: "baixo", dirs: ["baixo"], w: 1.6, h: 1.6, massa: 5,
    dica: "Mede quanta luz o chão reflete: perto de 0 no preto, perto de 95 no branco.",
    uso: "sensor.luz(1)" },
  barra: { curto: "Barra", nome: "Barra de refletância", grupo: "sensor", cor: "#c9b6ff", dir: "baixo", dirs: ["baixo"], w: 1.6, h: 6.4, massa: 12,
    dica: "Vários sensores de refletância lado a lado (3, 5 ou 8). Ótima para seguir linha.",
    uso: "sensor.barra(1, 3) · sensor.posicao_linha(1)" },
  ultrassom: { curto: "Ultrassom", nome: "Ultrassônico", grupo: "sensor", cor: "#8fd651", dir: "frente", dirs: LADOS, w: 2.6, h: 4.6, massa: 20,
    dica: "Mede a distância até um objeto (3 a 250 cm) com um cone de som. Sem nada na frente: 255.",
    uso: "sensor.distancia(4)" },
  ir_dist: { curto: "Dist. IR", nome: "Distância infravermelho", grupo: "sensor", cor: "#8fd651", dir: "frente", dirs: LADOS, w: 1.8, h: 3.0, massa: 10,
    dica: "Raio fino e preciso, de 4 a 80 cm. Sem nada na frente: 100.",
    uso: "sensor.distancia(3)" },
  obstaculo: { curto: "Obstáculo", nome: "Sensor de obstáculo", grupo: "sensor", cor: "#ff7a6b", dir: "frente", dirs: LADOS, w: 1.6, h: 2.6, massa: 6,
    dica: "Responde verdadeiro quando tem algo a menos de 12 cm. Simples e rápido.",
    uso: "sensor.obstaculo(2)" },
  toque: { curto: "Toque", nome: "Sensor de toque", grupo: "sensor", cor: "#ff7a6b", dir: "frente", dirs: LADOS, w: 2.0, h: 2.4, massa: 10,
    dica: "Um botão que aperta quando o robô encosta em algo.",
    uso: "sensor.toque(1)" },
  giro: { curto: "Giroscópio", nome: "Giroscópio", grupo: "sensor", cor: "#f2c418", dir: "frente", dirs: ["frente"], w: 2.0, h: 2.0, massa: 8,
    dica: "Mede quanto o robô girou desde o início (graus, positivo para a direita).",
    uso: "sensor.angulo(5) · sensor.zerar_angulo(5)" },
  bussola: { curto: "Bússola", nome: "Bússola", grupo: "sensor", cor: "#f2c418", dir: "frente", dirs: ["frente"], w: 2.0, h: 2.0, massa: 8,
    dica: "Diz para onde o robô aponta: 0 = norte (para cima na vista de cima), 90 = leste.",
    uso: "sensor.bussola(6)" },
  motor_medio: { nome: "Motor médio", grupo: "atuador", cor: "#7b4fd6", dir: "frente", dirs: ["frente"], w: 3.0, h: 3.0, massa: 60,
    dica: "Motor extra com encoder, para mecanismos.",
    uso: 'motor.ligar("C", 50) · motor.girar_graus("C", 50, 90)' },
  servo: { nome: "Servo", grupo: "atuador", cor: "#7b4fd6", dir: "frente", dirs: LADOS, w: 2.2, h: 3.0, massa: 15,
    dica: "Gira até um ângulo exato (0 a 180°).",
    uso: 'servo.angulo("D", 90)' },
  garra: { nome: "Garra", grupo: "atuador", cor: "#8fd651", dir: "frente", dirs: ["frente", "tras"], w: 6.0, h: 6.0, massa: 50,
    dica: "Abre e fecha para pegar uma vítima (bola) que está bem na frente dela.",
    uso: 'garra.abrir("C") · garra.fechar("C")' },
  braco_garra: { nome: "Braço com garra", grupo: "atuador", cor: "#8fd651", dir: "frente", dirs: ["frente"], w: 6.0, h: 8.0, massa: 80,
    dica: "Garra num braço que sobe e desce. Pega a bola embaixo e levanta.",
    uso: 'garra.fechar("C") · braco.subir("C") · braco.descer("C")' },
  cacamba: { nome: "Caçamba coletora", grupo: "atuador", cor: "#8fd651", dir: "frente", dirs: ["frente", "tras"], w: 6.0, h: 10.0, massa: 70,
    dica: "Recolhe até 3 bolas que estão na frente e despeja todas de uma vez.",
    uso: 'cacamba.coletar("C") · cacamba.despejar("C")' },
  led: { nome: "LED colorido", grupo: "atuador", cor: "#ff7a6b", dir: "frente", dirs: ["frente"], w: 1.2, h: 1.2, massa: 2,
    dica: "Acende numa cor. Bom para avisar o que o robô está pensando.",
    uso: 'led.cor("E", "verde")' },
  buzina: { nome: "Buzina", grupo: "atuador", cor: "#ff7a6b", dir: "frente", dirs: ["frente"], w: 1.8, h: 1.8, massa: 4,
    dica: "Toca bipes e notas.",
    uso: 'buzina.bipe("F") · buzina.nota("F", 440, 0.3)' },
  alca: { nome: "Alça", grupo: "estrutura", cor: "#9aa3ad", dir: "frente", dirs: ["frente"], w: 2.0, h: 8.0, massa: 10,
    dica: "Obrigatória na OBR: o árbitro pega o robô por ela.", uso: "" },
  botao: { nome: "Botão de partida", grupo: "estrutura", cor: "#9aa3ad", dir: "frente", dirs: ["frente"], w: 1.6, h: 1.6, massa: 3,
    dica: "Um único botão visível para iniciar o robô (regra da OBR).", uso: "" },
};

export const ORDEM_PECAS: TipoPeca[] = [
  "linha", "cor", "ir", "barra", "ultrassom", "ir_dist", "obstaculo", "toque", "giro", "bussola",
  "garra", "braco_garra", "cacamba", "servo", "motor_medio", "led", "buzina", "alca", "botao",
];

export const ehSensor = (t: TipoPeca) => INFO_PECA[t].grupo === "sensor";
export const ehAtuador = (t: TipoPeca) => INFO_PECA[t].grupo === "atuador";

export const PORTAS_SENSOR = ["1", "2", "3", "4", "5", "6", "7", "8"];
export const PORTAS_MOTOR = ["A", "B", "C", "D", "E", "F", "G", "H"];

export const NOMES_CHASSI: Record<Robo["chassi"], string> = {
  dif2: "2 rodas + bola boba",
  dif4: "4 rodas",
  esteira: "Esteiras",
  omni: "Omni (mecanum, 4 motores)",
};

/** Portas dos motores das rodas (escolhidas pelo aluno na montagem). */
export function portasRodas(r: Robo): string[] {
  const n = r.chassi === "omni" ? 4 : 2;
  const base = r.rodas?.length ? [...r.rodas] : ["A", "B", "C", "D"];
  // garante a quantidade certa e sem repetição
  const out: string[] = [];
  for (const p of base) if (out.length < n && PORTAS_MOTOR.includes(p) && !out.includes(p)) out.push(p);
  for (const p of PORTAS_MOTOR) if (out.length < n && !out.includes(p) && !r.pecas.some((q) => q.porta === p)) out.push(p);
  return out;
}

/** Nomes das rodas na ordem das portas. */
export function nomesRodas(r: Robo): string[] {
  return r.chassi === "omni" ? ["Roda da frente, esquerda", "Roda da frente, direita", "Roda de trás, esquerda", "Roda de trás, direita"] : ["Roda esquerda", "Roda direita"];
}

/** Posição de cada roda motorizada no robô (x para a frente, y para a direita). */
export function posicoesRodas(r: Robo): [number, number][] {
  const c = retChassi(r), raio = r.roda / 2, zr = r.largura / 2;
  if (r.chassi === "omni") {
    const xf = c.xmax - raio - 0.5, xt = c.xmin + raio + 0.5;
    return [[xf, -zr], [xf, zr], [xt, -zr], [xt, zr]];
  }
  return [[0, -zr], [0, zr]];
}

export function proximaPorta(r: Robo, tipo: TipoPeca): string {
  if (INFO_PECA[tipo].grupo === "estrutura") return "";
  const usadas = new Set(r.pecas.map((p) => p.porta));
  if (ehSensor(tipo)) return PORTAS_SENSOR.find((p) => !usadas.has(p)) ?? "";
  for (const p of portasRodas(r)) usadas.add(p);
  return PORTAS_MOTOR.find((p) => !usadas.has(p)) ?? "";
}

/** Retângulo do chassi em coordenadas do robô (x para a frente). */
export function retChassi(r: Robo) {
  const frente = r.comprimento * 0.62;
  return { xmin: frente - r.comprimento, xmax: frente, ymin: -r.largura / 2 + 1.4, ymax: r.largura / 2 - 1.4 };
}

/** Caixa que envolve o robô inteiro (chassi, rodas e peças): usada nas colisões. */
export function limitesRobo(r: Robo, semGarras = false) {
  const c = retChassi(r);
  let xmin = c.xmin, xmax = c.xmax;
  const raio = r.roda / 2;
  let ymin = -r.largura / 2 - 1.3, ymax = r.largura / 2 + 1.3;
  xmin = Math.min(xmin, -raio); xmax = Math.max(xmax, raio);
  if (r.chassi !== "dif2") { xmin = Math.min(xmin, c.xmin); }
  for (const p of r.pecas) {
    const i = INFO_PECA[p.tipo];
    const giro = p.dir === "esquerda" || p.dir === "direita";
    const w = giro ? i.h : i.w, h = giro ? i.w : i.h;
    // peças viradas para baixo ficam embaixo do chassi e não batem em nada
    if (p.dir === "baixo") continue;
    // garra e caçamba abertas "abraçam" a bola: não empurram
    if (semGarras && (p.tipo === "garra" || p.tipo === "braco_garra" || p.tipo === "cacamba")) continue;
    xmin = Math.min(xmin, p.x - w / 2); xmax = Math.max(xmax, p.x + w / 2);
    ymin = Math.min(ymin, p.y - h / 2); ymax = Math.max(ymax, p.y + h / 2);
  }
  return { xmin, xmax, ymin, ymax };
}

export function massaRobo(r: Robo) {
  return 450 + r.pecas.reduce((s, p) => s + INFO_PECA[p.tipo].massa, 0);
}

let contador = 0;
export function novaPeca(r: Robo, tipo: TipoPeca, x: number, y: number): Peca {
  const info = INFO_PECA[tipo];
  contador++;
  const p: Peca = { id: `${tipo}_${Date.now().toString(36)}_${contador}`, tipo, porta: proximaPorta(r, tipo), x, y, dir: info.dir };
  if (tipo === "barra") p.n = 5;
  return p;
}

/** Robô inicial: simples, com 2 rodas e 2 sensores seguidores de linha. Sem programa. */
export function roboPadrao(): Robo {
  return {
    versao_formato: 1,
    nome: "Meu robô",
    chassi: "dif2",
    largura: 14,
    comprimento: 16,
    roda: 5.6,
    rodas: ["A", "B"],
    pecas: [
      { id: "linha_esq", tipo: "linha", porta: "1", x: 8, y: -2.2, dir: "baixo" },
      { id: "linha_dir", tipo: "linha", porta: "2", x: 8, y: 2.2, dir: "baixo" },
      { id: "alca", tipo: "alca", porta: "", x: -3, y: 0, dir: "frente" },
    ],
  };
}

/** Monta um robô com o chassi padrão e as peças pedidas. */
export function roboCom(pecas: Omit<Peca, "id">[]): Robo {
  const r = roboPadrao();
  r.pecas = [...pecas.map((p, i) => ({ ...p, id: `${p.tipo}_${i}` })), { id: "alca", tipo: "alca", porta: "", x: -3, y: 0, dir: "frente" }];
  return r;
}
