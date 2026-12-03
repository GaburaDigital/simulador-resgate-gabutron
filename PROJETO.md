# PROJETO

- linha: gaburaverso
- nome: Simulador Robô de Resgate · GabuTRON
- repositorio: simulador-resgate-gabutron
- publico: alunos de 11 a 14 anos (robótica, preparação para a OBR · Resgate)
- plataforma: web (celular Android 4 GB+ e computador)
- duracao: livre (ferramenta de prática; missões virão depois)
- licenca_codigo: MIT
- licenca_arte_marca: reservada (nome Gabura, GabuTRON/MetalgabuTRON e arte fora da MIT)
- engine: TypeScript + Vite + three.js; linguagem PSEUDO embutida (public/pseudo)
- perfil: ver skill da linha gaburaverso

## Resumo

Simulador de robótica que funciona bem no celular. O aluno monta o robô com a placa
imaginária EV42 (paródia do EV3), escolhe sensores e atuadores, programa em blocos ou
texto com a linguagem PSEUDO e vê o robô funcionando em pistas inspiradas na OBR
(Robótica de Resgate): linha, verdes, gap, lombada, obstáculo, rampa, gangorra e sala de resgate.

## Decisões registradas (03/12/2026)

- Repositório próprio; o PSEUDO entra como arquivos prontos em `public/pseudo/` (copiados de GaburaDigital/pseudo `dist/`).
- 3D leve (three.js, sem sombras nem pós-processamento) com física própria, simples e previsível.
- Configuração "modo ideal" (padrão) e "modo realidade" (ruído, motores diferentes, giroscópio que escorrega); o modo aparece no relatório.
- Indicadores visuais (raios e manchas dos sensores) podem ser escondidos; os LEDs dos sensores ficam sempre.
- Peças são módulos com cabo próprio (tipo RJ45): basta escolher a porta (1–8 sensores, A–H motores). Rodas usam A e B (omni: A–D).
- Funções no estilo EV3/Open Roberta com porta: `motor.ligar("A", 50)`, `sensor.luz(1)`, `robo.andar_cm(20, 50)`.
- Placa EV42 com o sistema "GabuTRON": cabeça em ASCII art e falas engraçadas na tela.
- Só português por enquanto. Sem pontuação/árbitro da OBR nesta fase (virá com as missões).
- Projeto salvo no aparelho (localStorage) e baixável (.gabutron.json). Relatório em HTML (vira PDF pela impressão) com data, hora, nome/apelido, montagem, programa, modo e observações.
- (03/12, revisão 1) Sem emoji na interface: todos os ícones são SVG próprios (`src/interface/icones.ts`, traço 2 px, grade 24).
- (03/12, revisão 1) Projeto novo começa com robô simples (2 rodas + 2 sensores seguidores de linha) e sem programa.
- (03/12, revisão 1) Exemplos abrem com "Tem certeza?", opção de montar o robô e abrir a pista do exemplo, e botão Desfazer.
- (03/12, revisão 1) Novo "Sensor seguidor de linha" (IR digital): `sensor.linha(porta)` → verdadeiro no claro, falso no preto. Leitura IR: cores refletem como claro.
- (03/12, revisão 1) Motores das rodas visíveis e configuráveis: `robo.rodas` guarda as portas (padrão A e B; omni A–D).
- (03/12, revisão 1) Montagem com zoom, arrastar a vista e centralizar. "Funções do robô" cobre a tela no celular e mostra texto ou blocos.
- Primeiro teste com alunos: 03/12/2026, 15h. Próximo passo: missões (seguidor, cores, desvio, resgate).

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `src/simulador/` | `mundo.ts` (física, motores, sensores, bolas) e `cena3d.ts` (three.js) |
| `src/montagem/` | catálogo de peças da EV42 e tela de montagem |
| `src/pista/` | ladrilhos (30 × 30 cm), pistas prontas, chão (imagem lida pelos sensores) e editor |
| `src/programacao/` | extensões PSEUDO da EV42, editores (blocos/texto) e exemplos |
| `src/interface/` | tela da EV42 com o GabuTRON e relatório |
| `src/nucleo/` | projeto (salvar/abrir) e sons |
| `public/pseudo/` | motor, editor de texto e blocos do PSEUDO (MIT) |
| `testes/` | testes no Chrome sem tela (Playwright) |
