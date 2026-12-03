// Pistas prontas. Cada célula da grade é escrita com 3 caracteres:
// letra do ladrilho + rotação (0..3, horário) + nível (0..9). "..." = liso, "###" = sem piso.
// Rotação 0: o robô entra por baixo e segue para cima.
// Letras: veja LADRILHOS em ladrilhos.ts.

import type { Arena, ObjetoArena, Traco } from "../tipos";

function grade(linhas: string[]) {
  const celulas = linhas.map((l) => l.trim().split(/\s+/));
  const colunas = celulas[0].length;
  const lad = celulas.flat().map((c) => {
    if (c === "###") return null;
    if (c === "...") return { t: ".", r: 0, n: 0 };
    return { t: c[0], r: Number(c[1] ?? 0), n: Number(c[2] ?? 0) };
  });
  return { colunas, linhas: celulas.length, ladrilhos: lad };
}

function arena(nome: string, linhas: string[], inicio: Arena["inicio"], objetos: ObjetoArena[] = [], tracos: Traco[] = []): Arena {
  return { versao_formato: 1, nome, ...grade(linhas), tracos, objetos, inicio };
}

const bola = (x: number, y: number, cor: "prata" | "preta"): ObjetoArena => ({ tipo: "bola", x, y, r: 2.25, cor });

export const PISTAS: { id: string; nome: string; resumo: string; criar: () => Arena }[] = [
  {
    id: "oval", nome: "1 · Oval", resumo: "Primeiro seguidor de linha: retas e curvas suaves.",
    criar: () => arena("Oval", [
      "C00 R10 R10 R10 C10",
      "R00 ... ... ... R00",
      "R00 ... ... ... R00",
      "C30 R10 I10 R10 C20",
    ], { x: 75, y: 105, ang: 0 }),
  },
  {
    id: "curvas", nome: "2 · Curvas e zigue-zague", resumo: "Ondas e zigue-zague: ajuste a velocidade nas curvas.",
    criar: () => arena("Curvas e zigue-zague", [
      "C00 R10 W10 R10 R10 C10",
      "Z00 ... ... ... ... R00",
      "R00 ... ... ... ... W00",
      "C30 R10 I10 Z10 R10 C20",
    ], { x: 75, y: 105, ang: 0 }),
  },
  {
    id: "noventa", nome: "3 · 90° e marcações verdes", resumo: "Cantos retos e um T com verde: siga a marcação!",
    criar: () => arena("90° e marcações verdes", [
      "Q00 R10 U30 R10 Q10",
      "R00 ... R00 ... R00",
      "R00 ... R00 ... R00",
      "R00 ... R00 ... R00",
      "Q30 I10 u10 R10 Q20",
    ], { x: 45, y: 135, ang: 0 }),
  },
  {
    id: "obstaculo", nome: "4 · Obstáculos", resumo: "Use o ultrassônico para desviar e voltar para a linha.",
    criar: () => arena("Obstáculos", [
      "... ... ... ... ... ... ...",
      "... C00 R10 O10 R10 C10 ...",
      "... R00 ... ... ... R00 ...",
      "... C30 I10 R10 O10 C20 ...",
      "... ... ... ... ... ... ...",
    ], { x: 75, y: 105, ang: 0 }),
  },
  {
    id: "gap", nome: "5 · Gap e lombadas", resumo: "A linha some por 10 cm e há lombadas no caminho.",
    criar: () => arena("Gap e lombadas", [
      "C00 R10 G10 L10 R10 C10",
      "G00 ... ... ... ... L00",
      "R00 ... ... ... ... R00",
      "C30 R10 I10 L10 G10 C20",
    ], { x: 75, y: 105, ang: 0 }),
  },
  {
    id: "rampa", nome: "6 · Rampa e gangorra", resumo: "Suba, desça e atravesse a gangorra sem cair.",
    criar: () => arena("Rampa e gangorra", [
      "... ... ... ... ... ... ... ... ...",
      "I10 R10 A10 R11 R11 A30 R10 S10 F10",
      "... ... ... ... ... ... ... ... ...",
    ], { x: 15, y: 45, ang: 0 }),
  },
  {
    id: "sala", nome: "7 · Sala de resgate", resumo: "Encontre as vítimas e leve para as áreas verde e vermelha.",
    criar: () => arena("Sala de resgate", [
      "... ... ... ... ...",
      "... ... ... ... ...",
      "... ... ... ... ...",
      "... R00 ... ... R00",
      "... I00 ... ... F20",
    ], { x: 45, y: 135, ang: -90 }, [
      {
        tipo: "sala", x: 30, y: 0, w: 120, h: 90,
        entrada: { lado: "baixo", pos: 15 }, saida: { lado: "baixo", pos: 105 },
        areas: [{ canto: "ce", cor: "verde" }, { canto: "cd", cor: "vermelha" }],
      },
      bola(70, 30, "prata"), bola(110, 55, "prata"), bola(95, 20, "preta"),
    ]),
  },
  {
    id: "obr", nome: "8 · Arena OBR", resumo: "Percurso completo: gap, gangorra, obstáculo, sala e chegada.",
    criar: () => arena("Arena OBR", [
      "... ... ... ... ... ... ... ...",
      "... ... ... ... Q00 ... ... ...",
      "C00 S10 O10 L10 Q20 ... ... ...",
      "G00 ... ... ... ... ... R00 ...",
      "R00 ... Q00 R10 W10 R10 D20 Y10",
      "I00 ... F20 ... ... ... Y20 ...",
    ], { x: 15, y: 165, ang: -90 }, [
      {
        tipo: "sala", x: 150, y: 0, w: 90, h: 90,
        entrada: { lado: "esquerda", pos: 45 }, saida: { lado: "baixo", pos: 45 },
        areas: [{ canto: "ce", cor: "verde" }, { canto: "cd", cor: "vermelha" }],
      },
      bola(180, 20, "prata"), bola(215, 55, "prata"), bola(195, 70, "preta"),
    ]),
  },
  {
    id: "cores", nome: "9 · Caminho de cores", resumo: "Cada cor é uma ordem: verde segue, azul vira, vermelho para.",
    criar: () => arena("Caminho de cores", [
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
    ], { x: 20, y: 105, ang: 0 }, [], [
      { cor: "verde", largura: 14, pontos: [[45, 105]] },
      { cor: "amarelo", largura: 14, pontos: [[85, 105]] },
      { cor: "azul", largura: 14, pontos: [[125, 105]] },
      { cor: "verde", largura: 14, pontos: [[125, 65]] },
      { cor: "azul", largura: 14, pontos: [[125, 25]] },
      { cor: "amarelo", largura: 14, pontos: [[85, 25]] },
      { cor: "vermelho", largura: 14, pontos: [[45, 25]] },
    ]),
  },
  {
    id: "garra", nome: "10 · Treino de garra", resumo: "Bolas soltas para pegar com a garra ou a caçamba.",
    criar: () => arena("Treino de garra", [
      "... ... ... ... ...",
      "... ... ... ... ...",
      "... ... ... ... ...",
    ], { x: 25, y: 45, ang: 0 }, [
      bola(105, 45, "prata"), bola(70, 15, "preta"), bola(120, 75, "prata"),
    ], [
      { cor: "verde", largura: 2.5, pontos: [[150, 0], [150, 30], [120, 0], [150, 0]] },
    ]),
  },
  {
    id: "livre", nome: "11 · Campo livre", resumo: "Área aberta com pilares e bolas para testar sensores.",
    criar: () => arena("Campo livre", [
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
      "... ... ... ... ... ...",
    ], { x: 30, y: 75, ang: 0 }, [
      { tipo: "cilindro", x: 90, y: 75, r: 6, altura: 15, cor: "#4f7fd6" },
      { tipo: "caixa", x: 140, y: 40, w: 12, h: 12, ang: 20, altura: 15, cor: "#c2553f" },
      { tipo: "caixa", x: 135, y: 115, w: 20, h: 6, ang: -15, altura: 15, cor: "#8a6fd6" },
      { tipo: "cilindro", x: 60, y: 125, r: 4, altura: 15, cor: "#d6a24f" },
      bola(110, 60, "prata"), bola(150, 85, "preta"),
    ]),
  },
];

export function pistaPorId(id: string): Arena {
  return (PISTAS.find((p) => p.id === id) ?? PISTAS[0]).criar();
}
