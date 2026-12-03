# Simulador Robô de Resgate · GabuTRON

<p align="center">
  <a href="https://gaburadigital.github.io/simulador-resgate-gabutron/"><img src="docs/qrcode.png" width="220" alt="QR code para abrir o simulador"></a>
</p>

<h3 align="center"><a href="https://gaburadigital.github.io/simulador-resgate-gabutron/">gaburadigital.github.io/simulador-resgate-gabutron</a></h3>

<p align="center">Aponte a câmera do celular para o QR code ou toque no link.</p>

Simulador de robótica feito para funcionar **bem no celular** e no computador. O aluno:

1. **Monta** o robô com a placa **EV42** (uma paródia do EV3), escolhendo sensores e atuadores;
2. **Programa** em **blocos** ou **texto** com a linguagem [PSEUDO](https://github.com/GaburaDigital/pseudo);
3. **Simula** e vê o robô funcionando em pistas inspiradas na **OBR · Robótica de Resgate**.

**Dica:** na primeira visita, use **Adicionar à tela inicial** (ou **Instalar**) no navegador para abrir como app. Depois, em **Configurações**, toque em **Preparar para usar sem internet**.

## O que tem

- **Montagem** numa grade de furos (1 cm), vista de cima. Chassi de 2 rodas + bola boba, 4 rodas, esteiras ou omni (mecanum). Dá para ajustar a distância entre rodas, o comprimento e o diâmetro da roda.
- **Motores e rodas:** cada roda tem o seu motor grande (roxo no desenho), ligado numa porta de A a H. Toque na roda ou no motor para trocar a porta. Os comandos `robo.*` usam essas portas sozinhos.
- **Zoom e centralizar** na montagem (botões, roda do mouse ou pinça com dois dedos), passos de 0,5 / 1 / 2 cm para ajuste fino.
- **Sensores (portas 1–8):** seguidor de linha (IR digital: verdadeiro no claro, falso no preto), cor, refletância (IR), barra de refletância (3, 5 ou 8 sensores), ultrassônico, distância infravermelho, obstáculo, toque, giroscópio e bússola.
- **Atuadores (portas A–H):** motores das rodas, motor médio, servo, garra, braço com garra, caçamba coletora, LED e buzina.
- **Placa EV42** com tela, LED e bipe. Na tela mora o **GabuTRON**, uma cabeça em ASCII que comenta o que acontece (com humor).
- **Começa simples:** robô de 2 rodas com 2 sensores seguidores de linha e nenhum programa. Os **exemplos** perguntam "Tem certeza?", podem **montar o robô automaticamente** e abrir a pista certa, e têm **Desfazer**.
- **11 pistas prontas:** oval, curvas e zigue-zague, 90° e marcações verdes, obstáculos, gap e lombadas, rampa e gangorra, sala de resgate, arena OBR completa, caminho de cores, treino de garra e campo livre.
- **Editor de pistas:** ladrilhos de 30 × 30 cm (reta, curvas, cruzamentos com verde, beco sem saída, gap, obstáculo, lombada, rampa, gangorra, chegada...), níveis, buracos, desenho livre no chão, obstáculos, paredes, bolas (vítimas) e sala de resgate.
- **Modo ideal × modo realidade:** no modo realidade os sensores têm ruído, os motores não são iguais, o giroscópio escorrega e as rodas patinam.
- **Indicadores** (raios e manchas dos sensores) que podem ser escondidos, e LEDs nos sensores que acendem quando eles "veem" algo.
- **Robô parado:** arraste o robô na arena para ver as leituras dos sensores (calibração).
- **Projeto** salvo no aparelho e baixável. **Relatório** com data, hora, nome, montagem, programa, modo da simulação e observações do aluno.

## Funções da EV42 (PSEUDO)

```lua
--!idioma pt
quando inicio faca
    para sempre faca
        local esquerda = sensor.linha(1)   -- verdadeiro = claro, falso = preto
        local direita = sensor.linha(2)
        se esquerda e direita entao
            robo.rodas(35, 35)
        senaose nao esquerda entao
            robo.rodas(-10, 40)
        senaose nao direita entao
            robo.rodas(40, -10)
        fim
    fim
fim
```

| Grupo | Exemplos |
| --- | --- |
| Robô | `robo.andar(50)`, `robo.rodas(40, 20)`, `robo.direcao(30, 50)`, `robo.andar_cm(20, 50)`, `robo.girar(90, 40)`, `robo.parar()` |
| Motor | `motor.ligar("C", 50)`, `motor.girar_graus("C", 50, 360)`, `motor.graus("A")`, `motor.zerar("A")` |
| Sensores | `sensor.linha(1)`, `sensor.cor(1)`, `sensor.ve_cor(1, "verde")`, `sensor.luz(1)`, `sensor.rgb(1)`, `sensor.barra(1, 3)`, `sensor.posicao_linha(1)`, `sensor.distancia(4)`, `sensor.obstaculo(3)`, `sensor.toque(3)`, `sensor.angulo(5)`, `sensor.bussola(6)` |
| Garra e atuadores | `garra.abrir("C")`, `garra.fechar("C")`, `garra.segurando("C")`, `braco.subir("C")`, `cacamba.coletar("C")`, `servo.angulo("D", 90)`, `led.cor("E", "verde")`, `buzina.bipe("F")` |
| EV42 | `ev42.mostrar("Oi")`, `ev42.linha(2, "texto")`, `ev42.gabutron("feliz")`, `ev42.luz_placa("vermelho")`, `ev42.bipe()`, `ev42.tempo()` |
| Eventos | `quando bater faca ... fim`, `quando botao_ev42 faca ... fim` |

A lista completa aparece no botão **Funções do robô**, na aba Programar.

## Rodar no computador

```
npm install
npm run dev        # abre em http://localhost:5173/simulador-resgate-gabutron/
npm run build      # gera dist/
npm test           # testes no Chrome sem tela (precisa de: pip install playwright && playwright install chromium)
```

Para testar no celular pela rede local, use o endereço que o `npm run dev` mostra em "Network". Para depurar no Android, use `chrome://inspect` com o celular no USB.

### Atualizar o PSEUDO

Os arquivos `public/pseudo/pseudo.js`, `pseudo-editor.js` e `pseudo-blocos.js` vêm da pasta `dist/` do repositório [GaburaDigital/pseudo](https://github.com/GaburaDigital/pseudo). Para atualizar, copie os três de novo.

## Licença

O **código** deste projeto está sob a licença MIT (veja `LICENSE`). O PSEUDO também é MIT (`public/pseudo/LICENSE-PSEUDO.txt`).

O **logo, o nome Gabura, os personagens (como o GabuTRON/MetalgabuTRON) e a arte** não estão incluídos na licença MIT:
são de uso reservado do Gabura Digital. Você pode estudar e reutilizar o código,
mas não use a marca nem os personagens em outros projetos sem autorização.

As regras e medidas das pistas se inspiram no manual público da OBR (Olimpíada Brasileira de Robótica). Este simulador não é um produto oficial da OBR.
