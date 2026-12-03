// Tipos compartilhados do simulador: robô montado, arena (pista) e projeto salvo.
// Unidades: centímetros e graus. Vista de cima: x para a direita, y para baixo,
// ângulo 0 = para a direita e positivo = sentido horário (igual à tela).

export type Chassi = "dif2" | "dif4" | "esteira" | "omni";

export type TipoPeca =
  | "linha" | "cor" | "ir" | "barra" | "ultrassom" | "ir_dist" | "obstaculo" | "toque" | "giro" | "bussola"
  | "motor_medio" | "servo" | "garra" | "braco_garra" | "cacamba" | "led" | "buzina"
  | "alca" | "botao";

export type DirecaoPeca = "frente" | "tras" | "esquerda" | "direita" | "baixo";

export interface Peca {
  id: string;
  tipo: TipoPeca;
  /** "1".."8" para sensores, "A".."H" para atuadores, "" para peças sem porta. */
  porta: string;
  /** Posição no robô: x para a frente, y para a direita (cm), a partir do eixo das rodas. */
  x: number;
  y: number;
  dir: DirecaoPeca;
  /** Barra de refletância: quantidade de sensores (3, 5 ou 8). */
  n?: number;
}

export interface Robo {
  versao_formato: 1;
  nome: string;
  chassi: Chassi;
  /** Distância entre as rodas (cm). */
  largura: number;
  /** Comprimento do chassi (cm). */
  comprimento: number;
  /** Diâmetro das rodas (cm). */
  roda: number;
  /**
   * Portas dos motores grandes que giram as rodas (cada roda tem o seu motor).
   * 2 rodas, 4 rodas e esteiras: [esquerda, direita]. Omni: [frente-esq., frente-dir., trás-esq., trás-dir.].
   */
  rodas: string[];
  pecas: Peca[];
}

/** Ladrilho de 30 × 30 cm: tipo (letra), rotação (0..3, horário) e nível (altura). */
export interface Ladrilho {
  t: string;
  r: number;
  n: number;
}

export type CorChao = "preto" | "verde" | "vermelho" | "prata" | "azul" | "amarelo" | "branco" | "laranja";

export interface Traco {
  cor: CorChao;
  /** Largura do traço (cm). */
  largura: number;
  pontos: [number, number][];
}

export type ObjetoArena =
  | { tipo: "caixa"; x: number; y: number; w: number; h: number; ang: number; altura: number; cor: string }
  | { tipo: "cilindro"; x: number; y: number; r: number; altura: number; cor: string }
  | { tipo: "bola"; x: number; y: number; r: number; cor: "prata" | "preta" | "azul" | "vermelha" | "amarela" }
  | { tipo: "lombada"; x: number; y: number; w: number; h: number; ang: number }
  | { tipo: "sala"; x: number; y: number; w: number; h: number; entrada: Porta; saida: Porta | null; areas: AreaResgate[] };

/** Abertura na parede da sala de resgate: lado e posição ao longo do lado (cm a partir do canto). */
export interface Porta {
  lado: "cima" | "baixo" | "esquerda" | "direita";
  pos: number;
}

export interface AreaResgate {
  canto: "ce" | "cd" | "be" | "bd"; // cima-esquerda, cima-direita, baixo-esquerda, baixo-direita
  cor: "verde" | "vermelha";
}

export interface Arena {
  versao_formato: 1;
  nome: string;
  colunas: number;
  linhas: number;
  /** Ladrilhos linha por linha. null = sem piso (buraco / fora da arena). */
  ladrilhos: (Ladrilho | null)[];
  tracos: Traco[];
  objetos: ObjetoArena[];
  inicio: { x: number; y: number; ang: number };
}

export interface Configuracoes {
  /** "ideal": sensores e motores perfeitos. "realidade": ruído, folga e diferenças entre motores. */
  modo: "ideal" | "realidade";
  /** Mostrar raios dos sensores e valores na cena. */
  indicadores: boolean;
  som: boolean;
}

export interface Projeto {
  versao_formato: 1;
  app: "simulador-gabutron";
  aluno: string;
  observacoes: string;
  robo: Robo;
  programa: string;
  /** Último modo de edição usado pelo aluno. */
  editor: "blocos" | "texto";
  arena: Arena;
  config: Configuracoes;
  salvoEm: string;
}

export const TAM = 30; // tamanho de um ladrilho (cm)
export const ALTURA_NIVEL = 10.9; // rampa de 20° em um ladrilho: 30 × tan(20°)
