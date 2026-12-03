// Programas de exemplo em PSEUDO. Cada um diz que peças o robô precisa ter.

export interface Exemplo { id: string; nome: string; precisa: string; codigo: string }

export const EXEMPLOS: Exemplo[] = [
  {
    id: "seguidor2",
    nome: "Seguidor de linha (2 sensores de cor)",
    precisa: "Sensores de cor nas portas 1 (esquerda) e 2 (direita), olhando para o chão.",
    codigo: `--!idioma pt
-- Seguidor de linha com dois sensores de cor (portas 1 e 2)
-- Os sensores ficam um de cada lado da linha preta.
quando inicio faca
    ev42.mostrar("Seguindo a linha!")
    para sempre faca
        local esquerda = sensor.luz(1)
        local direita = sensor.luz(2)
        se esquerda < 40 entao
            -- a linha está embaixo do sensor da esquerda: vira para a esquerda
            robo.rodas(-10, 40)
        senaose direita < 40 entao
            robo.rodas(40, -10)
        senao
            robo.rodas(35, 35)
        fim
    fim
fim
`,
  },
  {
    id: "desvio",
    nome: "Seguir linha e desviar de obstáculo",
    precisa: "Sensores de cor nas portas 1 e 2 e ultrassônico na porta 4 (para a frente).",
    codigo: `--!idioma pt
-- Segue a linha e, quando vê um obstáculo perto, dá a volta nele.
-- O robô gira no lugar: precisa de espaço! Por isso ele se afasta bastante.
local funcao desviar()
    robo.parar()
    ev42.gabutron("surpreso")
    robo.andar_cm(-3, 30)      -- dá uma ré para ter espaço
    robo.girar(-90, 40)        -- vira para a esquerda
    robo.andar_cm(20, 40)
    robo.girar(90, 40)         -- volta a apontar para a frente
    robo.andar_cm(45, 40)      -- passa o obstáculo
    robo.girar(90, 40)         -- vira para a linha
    -- anda até achar a linha de novo
    robo.andar(30)
    espere ate sensor.luz(1) < 40 ou sensor.luz(2) < 40
    robo.andar_cm(5, 30)
    robo.girar(-90, 40)
fim

quando inicio faca
    para sempre faca
        se sensor.distancia(4) < 12 entao
            desviar()
        senaose sensor.luz(1) < 40 entao
            robo.rodas(-10, 40)
        senaose sensor.luz(2) < 40 entao
            robo.rodas(40, -10)
        senao
            robo.rodas(35, 35)
        fim
    fim
fim
`,
  },
  {
    id: "quadrado",
    nome: "Andar em quadrado",
    precisa: "Só as rodas (motores A e B).",
    codigo: `--!idioma pt
-- Desenha um quadrado: anda 30 cm e vira 90 graus, quatro vezes.
quando inicio faca
    repita 4 vezes
        robo.andar_cm(30, 50)
        robo.girar(90, 40)
        ev42.bipe()
    fim
    ev42.gabutron("feliz")
fim
`,
  },
  {
    id: "barra",
    nome: "Seguidor proporcional (barra de refletância)",
    precisa: "Barra de refletância na porta 1, olhando para o chão, na frente do robô.",
    codigo: `--!idioma pt
-- Seguidor proporcional: quanto mais longe a linha está do centro,
-- mais forte o robô corrige. Teste mudar o "ganho"!
local base = 40
local ganho = 0.45

quando inicio faca
    para sempre faca
        local erro = sensor.posicao_linha(1)   -- de -100 (esquerda) a 100 (direita)
        local correcao = erro * ganho
        robo.rodas(base + correcao, base - correcao)
        ev42.linha(1, \`erro: {erro}\`)
    fim
fim
`,
  },
  {
    id: "cores",
    nome: "Caminho de cores",
    precisa: "Sensor de cor na porta 1, olhando para o chão (use a pista 9).",
    codigo: `--!idioma pt
-- Cada cor é uma ordem:
-- verde = siga, amarelo = devagar, azul = vire à esquerda, vermelho = pare.
quando inicio faca
    robo.andar(35)
    para sempre faca
        local cor = sensor.cor(1)
        ev42.linha(1, \`cor: {cor}\`)
        se cor == "amarelo" entao
            robo.andar(15)
        senaose cor == "verde" entao
            robo.andar(35)
        senaose cor == "azul" entao
            -- o sensor fica 8 cm à frente das rodas: anda até o centro do quadrado
            robo.andar_cm(15, 30)
            robo.girar(-90, 30)
            robo.andar_cm(9, 30)    -- sai de cima do azul para não virar de novo
            robo.andar(35)
        senaose cor == "vermelho" entao
            robo.andar_cm(6, 30)
            robo.parar()
            ev42.gabutron("feliz")
            interrompa
        fim
    fim
fim
`,
  },
  {
    id: "resgate",
    nome: "Pegar uma vítima com a garra",
    precisa: "Ultrassônico na porta 4 e garra na porta C, na frente do robô (use a pista 10 · Treino de garra).",
    codigo: `--!idioma pt
-- Procura uma bola girando, vai até lá e fecha a garra.
quando inicio faca
    garra.abrir("C")
    -- gira devagar até o ultrassônico ver algo a menos de 60 cm
    robo.rodas(20, -20)
    espere ate sensor.distancia(4) < 60
    robo.parar()
    -- anda até ficar bem perto
    robo.andar(30)
    espere ate sensor.distancia(4) < 6
    robo.andar_cm(3, 20)
    garra.fechar("C")
    se garra.segurando("C") entao
        ev42.gabutron("feliz")
        ev42.mostrar("Peguei!")
    senao
        ev42.gabutron("triste")
    fim
fim
`,
  },
];
