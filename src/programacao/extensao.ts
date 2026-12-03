// Extensões do PSEUDO para a placa EV42: tudo o que o aluno pode mandar o robô fazer.
// Cada função tem nome nos 3 idiomas (por enquanto o jogo usa só o português),
// texto do bloco e a implementação que conversa com o mundo simulado.
// Estilo EV3/Open Roberta: o aluno indica a porta ("A".."H" para motores, 1..8 para sensores).

import type { Mundo } from "../simulador/mundo";
import { INFO_PECA, portasRodas } from "../montagem/pecas";
import type { Peca, TipoPeca } from "../tipos";

/** O que a extensão precisa da tela da EV42 e do som. */
export interface PlacaEV42 {
  escrever(texto: string): void;
  linha(n: number, texto: string): void;
  limpar(): void;
  rosto(humor: string): void;
  led(cor: string): void;
  bipe(): void;
  nota(freq: number, dur: number): void;
}

type N = { pt: string; en: string; es: string };
const n = (pt: string, en: string, es = pt): N => ({ pt, en, es });

declare const Pseudo: any; // vem de public/pseudo/pseudo.js

class ErroAluno extends Error {}

function textoPorta(v: unknown): string {
  return String(v ?? "").trim().toUpperCase();
}

const PT_TIPO = (t: TipoPeca) => INFO_PECA[t].nome.toLowerCase();

export function criarExtensoes(mundo: Mundo, placa: PlacaEV42, toque: () => void) {
  /** Procura a peça na porta e confere se é do tipo certo. */
  function peca(porta: unknown, tipos: TipoPeca[], oque: string): Peca {
    const p = textoPorta(porta);
    const pc = mundo.robo.pecas.find((x) => x.porta === p);
    if (!pc) {
      const ehMotor = /^[A-H]$/.test(p);
      throw new ErroAluno(`Não tem nada ligado na porta ${p || "(vazia)"}. Coloque ${oque} na aba Montar e ligue na porta ${p || (ehMotor ? "A..H" : "1..8")}.`);
    }
    if (!tipos.includes(pc.tipo)) {
      throw new ErroAluno(`A porta ${p} tem um ${PT_TIPO(pc.tipo)}, não ${oque}.`);
    }
    return pc;
  }

  function motor(porta: unknown) {
    const p = textoPorta(porta);
    const m = mundo.motores.get(p);
    if (!m) throw new ErroAluno(`Não tem motor na porta ${p || "(vazia)"}. As rodas usam ${portasRodas(mundo.robo).join(", ")}; outros motores aparecem quando você monta uma garra, servo ou motor médio.`);
    return m;
  }

  function num(v: unknown, nome: string): number {
    if (typeof v !== "number" || !isFinite(v)) throw new ErroAluno(`${nome} precisa ser um número.`);
    return v;
  }

  /** Gira um conjunto de motores um certo número de graus e espera todos terminarem. */
  function girarMotores(lista: [string, number, number][]): Promise<void> {
    toque();
    return new Promise((ok) => {
      let falta = lista.length;
      if (!falta) return ok();
      for (const [porta, pot, graus] of lista) {
        const m = motor(porta);
        const sentido = Math.sign(pot * graus) || 1;
        if (graus === 0 || pot === 0) { m.potencia = 0; if (--falta === 0) ok(); continue; }
        m.potencia = Math.abs(pot) * sentido;
        m.alvo = { ate: m.graus + Math.abs(graus) * sentido, sentido, fim: () => { if (--falta === 0) ok(); } };
      }
    });
  }

  function rodas(esq: number, dir: number) {
    const r = mundo.robo;
    toque();
    for (const m of mundo.motores.values()) m.alvo = null;
    for (const p of ladoE()) motor(p).potencia = esq;
    for (const p of ladoD()) motor(p).potencia = dir;
    void r;
  }

  // portas dos motores das rodas, como o aluno ligou na montagem
  const ladoE = () => { const p = portasRodas(mundo.robo); return mundo.robo.chassi === "omni" ? [p[0], p[2]] : [p[0]]; };
  const ladoD = () => { const p = portasRodas(mundo.robo); return mundo.robo.chassi === "omni" ? [p[1], p[3]] : [p[1]]; };

  // ------------------------------------------------------------------ motores e robô
  const motores = {
    id: "ev42_motores",
    names: n("Motores", "Motors", "Motores"),
    color: "#4C97FF",
    categoria: "screen",
    modules: [
      {
        id: "robot", names: n("robo", "robot"), luau: "Robo",
        functions: [
          { id: "drive", names: n("andar", "drive"), params: [{ type: "number", default: 50 }], block: n("andar com potência {0}", "drive at power {0}"),
            run: ([p]: any[]) => { const v = num(p, "A potência"); rodas(v, v); } },
          { id: "tank", names: n("rodas", "tank"), params: [{ type: "number", default: 50 }, { type: "number", default: 50 }], block: n("rodas: esquerda {0} direita {1}", "wheels: left {0} right {1}"),
            run: ([e, d]: any[]) => rodas(num(e, "A potência da esquerda"), num(d, "A potência da direita")) },
          { id: "steer", names: n("direcao", "steer"), params: [{ type: "number", default: 0 }, { type: "number", default: 50 }], block: n("andar com curva {0} e potência {1}", "steer {0} at power {1}"),
            run: ([c, p]: any[]) => {
              const s = Math.max(-100, Math.min(100, num(c, "A curva"))), v = num(p, "A potência");
              rodas(s >= 0 ? v : v * (1 + s / 50), s <= 0 ? v : v * (1 - s / 50));
            } },
          { id: "move_cm", names: n("andar_cm", "move_cm"), params: [{ type: "number", default: 20 }, { type: "number", default: 50 }], block: n("andar {0} cm com potência {1}", "move {0} cm at power {1}"),
            run: ([cm, p]: any[]) => {
              const graus = (num(cm, "A distância") / (Math.PI * mundo.robo.roda)) * 360;
              const v = num(p, "A potência");
              return girarMotores([...ladoE(), ...ladoD()].map((m) => [m, v, graus] as [string, number, number]));
            } },
          { id: "turn", names: n("girar", "turn"), params: [{ type: "number", default: 90 }, { type: "number", default: 40 }], block: n("girar {0} graus com potência {1}", "turn {0} degrees at power {1}"),
            run: ([g, p]: any[]) => {
              const r = mundo.robo;
              const k = r.chassi === "omni" ? (r.largura + r.comprimento * 0.6) / 2 : r.largura / 2;
              const graus = (k * num(g, "O ângulo") * Math.PI / 180) / (Math.PI * r.roda) * 360;
              const v = Math.abs(num(p, "A potência"));
              return girarMotores([...ladoE().map((m) => [m, v, graus] as [string, number, number]), ...ladoD().map((m) => [m, v, -graus] as [string, number, number])]);
            } },
          { id: "strafe", names: n("lateral", "strafe"), params: [{ type: "number", default: 50 }], block: n("andar de lado com potência {0}", "strafe at power {0}"),
            run: ([p]: any[]) => {
              if (mundo.robo.chassi !== "omni") throw new ErroAluno("Só o chassi Omni (mecanum) anda de lado. Troque o chassi na aba Montar.");
              const v = num(p, "A potência");
              toque();
              const pr = portasRodas(mundo.robo);
              motor(pr[0]).potencia = v; motor(pr[3]).potencia = v; motor(pr[1]).potencia = -v; motor(pr[2]).potencia = -v;
            } },
          { id: "stop", names: n("parar", "stop"), params: [], block: n("parar o robô", "stop the robot"),
            run: () => { rodas(0, 0); } },
        ],
      },
      {
        id: "motor", names: n("motor", "motor"), luau: "Motor",
        functions: [
          { id: "on", names: n("ligar", "on", "encender"), params: [{ type: "string", default: "A" }, { type: "number", default: 50 }], block: n("ligar motor {0} com potência {1}", "motor {0} on at power {1}"),
            run: ([p, v]: any[]) => { toque(); const m = motor(p); m.alvo = null; m.potencia = num(v, "A potência"); } },
          { id: "off", names: n("parar", "off", "apagar"), params: [{ type: "string", default: "A" }], block: n("parar motor {0}", "motor {0} off"),
            run: ([p]: any[]) => { const m = motor(p); m.alvo = null; m.potencia = 0; } },
          { id: "turn_degrees", names: n("girar_graus", "turn_degrees"), params: [{ type: "string", default: "A" }, { type: "number", default: 50 }, { type: "number", default: 360 }], block: n("girar motor {0} potência {1} por {2} graus", "turn motor {0} power {1} for {2} degrees"),
            run: ([p, v, g]: any[]) => girarMotores([[textoPorta(p), num(v, "A potência"), num(g, "Os graus")]]) },
          { id: "degrees", names: n("graus", "degrees"), params: [{ type: "string", default: "A" }], returns: "number", block: n("graus do motor {0}", "degrees of motor {0}"),
            run: ([p]: any[]) => Math.round(motor(p).graus) },
          { id: "reset", names: n("zerar", "reset"), params: [{ type: "string", default: "A" }], block: n("zerar graus do motor {0}", "reset degrees of motor {0}"),
            run: ([p]: any[]) => { motor(p).graus = 0; } },
        ],
      },
    ],
  };

  // ------------------------------------------------------------------ sensores
  const ler = (pc: Peca) => mundo.lerSensor(pc);
  const sensores = {
    id: "ev42_sensores",
    names: n("Sensores", "Sensors", "Sensores"),
    color: "#5CB1D6",
    categoria: "sensing",
    events: [
      { id: "bump", names: n("bater", "bump", "chocar") },
      { id: "ev42_button", names: n("botao_ev42", "ev42_button", "boton_ev42") },
    ],
    modules: [
      {
        id: "sensor", names: n("sensor", "sensor"), luau: "Sensor",
        functions: [
          { id: "line", names: n("linha", "line", "linea"), params: [{ type: "number", default: 1 }], returns: "boolean", block: n("seguidor de linha {0} vê claro?", "line sensor {0} sees light?"),
            run: ([p]: any[]) => ler(peca(p, ["linha"], "um sensor seguidor de linha")).valor },
          { id: "color", names: n("cor", "color"), params: [{ type: "number", default: 1 }], returns: "string", block: n("cor do sensor {0}", "color of sensor {0}"),
            run: ([p]: any[]) => mundo.lerChao(...mundo.posPeca(peca(p, ["cor"], "um sensor de cor"))).cor },
          { id: "sees", names: n("ve_cor", "sees_color", "ve_color"), params: [{ type: "number", default: 1 }, { type: "string", default: "verde" }], returns: "boolean", block: n("sensor {0} vê a cor {1}?", "sensor {0} sees {1}?"),
            run: ([p, c]: any[]) => mundo.lerChao(...mundo.posPeca(peca(p, ["cor"], "um sensor de cor"))).cor === String(c).toLowerCase().trim() },
          { id: "light", names: n("luz", "light"), params: [{ type: "number", default: 1 }], returns: "number", block: n("luz refletida do sensor {0}", "reflected light of sensor {0}"),
            run: ([p]: any[]) => {
              const pc = peca(p, ["cor", "ir", "barra", "linha"], "um sensor de cor ou de refletância");
              if (pc.tipo === "linha") return mundo.lerIR(...mundo.posPeca(pc));
              const v = ler(pc).valor;
              if (pc.tipo === "cor") return mundo.lerChao(...mundo.posPeca(pc)).luz;
              if (Array.isArray(v)) return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
              return v;
            } },
          { id: "rgb", names: n("rgb", "rgb"), params: [{ type: "number", default: 1 }], returns: "table", block: n("RGB do sensor {0}", "RGB of sensor {0}"),
            run: ([p]: any[]) => { const l = mundo.lerChao(...mundo.posPeca(peca(p, ["cor"], "um sensor de cor"))); return { r: l.r, g: l.g, b: l.b }; } },
          { id: "bar", names: n("barra", "bar"), params: [{ type: "number", default: 1 }, { type: "number", default: 1 }], returns: "number", block: n("luz do sensor {1} da barra {0}", "light of sensor {1} on bar {0}"),
            run: ([p, i]: any[]) => {
              const v = ler(peca(p, ["barra"], "uma barra de refletância")).valor as number[];
              const k = Math.round(num(i, "O número do sensor"));
              if (k < 1 || k > v.length) throw new ErroAluno(`A barra da porta ${textoPorta(p)} tem sensores de 1 a ${v.length} (da esquerda para a direita).`);
              return v[k - 1];
            } },
          { id: "line_position", names: n("posicao_linha", "line_position"), params: [{ type: "number", default: 1 }], returns: "number", block: n("posição da linha na barra {0}", "line position on bar {0}"),
            run: ([p]: any[]) => {
              const v = ler(peca(p, ["barra"], "uma barra de refletância")).valor as number[];
              let soma = 0, peso = 0;
              v.forEach((x, i) => { const escuro = Math.max(0, 90 - x); soma += escuro * (i - (v.length - 1) / 2); peso += escuro; });
              if (peso < 30) return 0;
              return Math.round((soma / peso) / ((v.length - 1) / 2) * 100);
            } },
          { id: "sees_line", names: n("ve_linha", "sees_line", "ve_linea"), params: [{ type: "number", default: 1 }], returns: "boolean", block: n("barra {0} vê linha?", "bar {0} sees line?"),
            run: ([p]: any[]) => (ler(peca(p, ["barra"], "uma barra de refletância")).valor as number[]).some((x) => x < 45) },
          { id: "distance", names: n("distancia", "distance"), params: [{ type: "number", default: 4 }], returns: "number", block: n("distância do sensor {0} (cm)", "distance of sensor {0} (cm)"),
            run: ([p]: any[]) => ler(peca(p, ["ultrassom", "ir_dist"], "um sensor de distância (ultrassônico ou infravermelho)")).valor },
          { id: "obstacle", names: n("obstaculo", "obstacle"), params: [{ type: "number", default: 3 }], returns: "boolean", block: n("sensor {0} vê obstáculo?", "sensor {0} sees obstacle?"),
            run: ([p]: any[]) => ler(peca(p, ["obstaculo"], "um sensor de obstáculo")).valor },
          { id: "touch", names: n("toque", "touch"), params: [{ type: "number", default: 3 }], returns: "boolean", block: n("toque {0} apertado?", "touch {0} pressed?"),
            run: ([p]: any[]) => ler(peca(p, ["toque"], "um sensor de toque")).valor },
          { id: "angle", names: n("angulo", "angle"), params: [{ type: "number", default: 5 }], returns: "number", block: n("ângulo do giroscópio {0}", "gyro {0} angle"),
            run: ([p]: any[]) => ler(peca(p, ["giro"], "um giroscópio")).valor },
          { id: "reset_angle", names: n("zerar_angulo", "reset_angle"), params: [{ type: "number", default: 5 }], block: n("zerar giroscópio {0}", "reset gyro {0}"),
            run: ([p]: any[]) => { peca(p, ["giro"], "um giroscópio"); mundo.zerarGiro(); } },
          { id: "compass", names: n("bussola", "compass"), params: [{ type: "number", default: 6 }], returns: "number", block: n("direção da bússola {0}", "compass {0} heading"),
            run: ([p]: any[]) => ler(peca(p, ["bussola"], "uma bússola")).valor },
        ],
      },
    ],
  };

  // ------------------------------------------------------------------ atuadores
  const espera = (s: number) => Pseudo.waitFor(s);
  const atuadores = {
    id: "ev42_atuadores",
    names: n("Garra e atuadores", "Gripper and actuators", "Garra y actuadores"),
    color: "#CF63CF",
    categoria: "sound",
    modules: [
      {
        id: "gripper", names: n("garra", "gripper"), luau: "Garra",
        functions: [
          { id: "open", names: n("abrir", "open"), params: [{ type: "string", default: "C" }], block: n("abrir garra {0}", "open gripper {0}"),
            run: ([p]: any[]) => { mundo.abrirGarra(peca(p, ["garra", "braco_garra"], "uma garra")); toque(); return espera(0.4); } },
          { id: "close", names: n("fechar", "close", "cerrar"), params: [{ type: "string", default: "C" }], block: n("fechar garra {0}", "close gripper {0}"),
            run: ([p]: any[]) => { mundo.fecharGarra(peca(p, ["garra", "braco_garra"], "uma garra")); toque(); return espera(0.4); } },
          { id: "holding", names: n("segurando", "holding", "sosteniendo"), params: [{ type: "string", default: "C" }], returns: "boolean", block: n("garra {0} segurando algo?", "gripper {0} holding?"),
            run: ([p]: any[]) => { const pc = peca(p, ["garra", "braco_garra"], "uma garra"); return mundo.bolas.some((b) => b.presa?.peca === pc.id); } },
        ],
      },
      {
        id: "arm", names: n("braco", "arm", "brazo"), luau: "Braco",
        functions: [
          { id: "up", names: n("subir", "up", "subir"), params: [{ type: "string", default: "C" }], block: n("subir braço {0}", "raise arm {0}"),
            run: ([p]: any[]) => { const pc = peca(p, ["braco_garra"], "um braço com garra"); mundo.bracos.get(pc.id)!.alto = true; return espera(0.6); } },
          { id: "down", names: n("descer", "down", "bajar"), params: [{ type: "string", default: "C" }], block: n("descer braço {0}", "lower arm {0}"),
            run: ([p]: any[]) => { const pc = peca(p, ["braco_garra"], "um braço com garra"); mundo.bracos.get(pc.id)!.alto = false; return espera(0.6); } },
        ],
      },
      {
        id: "bucket", names: n("cacamba", "bucket", "cubeta"), luau: "Cacamba",
        functions: [
          { id: "collect", names: n("coletar", "collect", "recoger"), params: [{ type: "string", default: "C" }], returns: "number", block: n("coletar com a caçamba {0}", "collect with bucket {0}"),
            run: ([p]: any[]) => mundo.coletarCacamba(peca(p, ["cacamba"], "uma caçamba")) },
          { id: "dump", names: n("despejar", "dump", "vaciar"), params: [{ type: "string", default: "C" }], block: n("despejar caçamba {0}", "dump bucket {0}"),
            run: ([p]: any[]) => { mundo.despejarCacamba(peca(p, ["cacamba"], "uma caçamba")); return espera(0.5); } },
        ],
      },
      {
        id: "servo", names: n("servo", "servo"), luau: "Servo",
        functions: [
          { id: "angle", names: n("angulo", "angle"), params: [{ type: "string", default: "D" }, { type: "number", default: 90 }], block: n("servo {0} para {1} graus", "servo {0} to {1} degrees"),
            run: ([p, g]: any[]) => {
              const pc = peca(p, ["servo"], "um servo");
              const s = mundo.servos.get(pc.id)!;
              const alvo = Math.max(0, Math.min(180, num(g, "O ângulo")));
              const t = Math.abs(alvo - s.angulo) / 240;
              s.alvo = alvo;
              return espera(t);
            } },
        ],
      },
      {
        id: "led", names: n("led", "led"), luau: "Led",
        functions: [
          { id: "color", names: n("cor", "color"), params: [{ type: "string", default: "E" }, { type: "string", default: "verde" }], block: n("LED {0} na cor {1}", "LED {0} color {1}"),
            run: ([p, c]: any[]) => { const pc = peca(p, ["led"], "um LED"); mundo.leds.set(pc.id, String(c).toLowerCase()); } },
          { id: "off", names: n("desligar", "off", "apagar"), params: [{ type: "string", default: "E" }], block: n("desligar LED {0}", "LED {0} off"),
            run: ([p]: any[]) => { const pc = peca(p, ["led"], "um LED"); mundo.leds.delete(pc.id); } },
        ],
      },
      {
        id: "buzzer", names: n("buzina", "buzzer", "bocina"), luau: "Buzina",
        functions: [
          { id: "beep", names: n("bipe", "beep", "pitido"), params: [{ type: "string", default: "F" }], block: n("bipe na buzina {0}", "beep buzzer {0}"),
            run: ([p]: any[]) => { peca(p, ["buzina"], "uma buzina"); placa.bipe(); return espera(0.15); } },
          { id: "tone", names: n("nota", "tone", "nota"), params: [{ type: "string", default: "F" }, { type: "number", default: 440 }, { type: "number", default: 0.3 }], block: n("buzina {0} toca {1} Hz por {2} s", "buzzer {0} plays {1} Hz for {2} s"),
            run: ([p, f, d]: any[]) => { peca(p, ["buzina"], "uma buzina"); const dur = num(d, "A duração"); placa.nota(num(f, "A frequência"), dur); return espera(dur); } },
        ],
      },
    ],
  };

  // ------------------------------------------------------------------ placa EV42
  const placaExt = {
    id: "ev42_placa",
    names: n("EV42", "EV42", "EV42"),
    color: "#9966FF",
    categoria: "io",
    modules: [
      {
        id: "ev42", names: n("ev42", "ev42"), luau: "EV42",
        functions: [
          { id: "show", names: n("mostrar", "show", "mostrar"), params: [{ type: "any" }], block: n("mostrar na tela {0}", "show on screen {0}"),
            run: ([t]: any[]) => { placa.escrever(paraTexto(t)); } },
          { id: "line", names: n("linha", "line", "linea"), params: [{ type: "number", default: 1 }, { type: "any" }], block: n("escrever na linha {0} da tela: {1}", "write on screen line {0}: {1}"),
            run: ([l, t]: any[]) => { placa.linha(Math.round(num(l, "A linha")), paraTexto(t)); } },
          { id: "clear", names: n("limpar", "clear", "limpiar"), params: [], block: n("limpar a tela", "clear the screen"),
            run: () => placa.limpar() },
          { id: "face", names: n("gabutron", "gabutron"), params: [{ type: "string", default: "feliz" }], block: n("GabuTRON faz cara de {0}", "GabuTRON makes a {0} face"),
            run: ([h]: any[]) => placa.rosto(String(h)) },
          { id: "status_led", names: n("luz_placa", "status_light", "luz_placa"), params: [{ type: "string", default: "verde" }], block: n("luz da placa {0}", "brick light {0}"),
            run: ([c]: any[]) => { const cor = String(c).toLowerCase(); mundo.ledPlaca = cor; placa.led(cor); } },
          { id: "beep", names: n("bipe", "beep", "pitido"), params: [], block: n("bipe da placa", "brick beep"),
            run: () => { placa.bipe(); return espera(0.15); } },
          { id: "tone", names: n("nota", "tone"), params: [{ type: "number", default: 440 }, { type: "number", default: 0.3 }], block: n("tocar {0} Hz por {1} s", "play {0} Hz for {1} s"),
            run: ([f, d]: any[]) => { const dur = num(d, "A duração"); placa.nota(num(f, "A frequência"), dur); return espera(dur); } },
          { id: "time", names: n("tempo", "time", "tiempo"), params: [], returns: "number", block: n("tempo desde o início (s)", "time since start (s)"),
            run: () => Math.round(mundo.tempo * 100) / 100 },
        ],
      },
    ],
  };

  return [motores, sensores, atuadores, placaExt] as any[];
}

function paraTexto(v: unknown): string {
  if (v === undefined || v === null) return "nulo";
  if (typeof v === "boolean") return v ? "verdadeiro" : "falso";
  if (typeof v === "number") return String(Math.round(v * 100) / 100);
  if (typeof v === "string") return v;
  try { const js = Pseudo.toJS(v); return JSON.stringify(js); } catch { return String(v); }
}

/** Lista de [id, número de valores, se devolve valor] para montar a caixa de blocos. */
export function blocosDasExtensoes(exts: any[]) {
  return exts.map((e) => ({
    nome: e.names.pt as string,
    estilo: "pz_" + e.categoria,
    funcoes: e.modules.flatMap((m: any) => m.functions.map((f: any) => ({ id: `${m.id}.${f.id}`, params: f.params ?? [], devolve: !!f.returns }))),
    eventos: (e.events ?? []).map((ev: any) => ev.id as string),
  }));
}
