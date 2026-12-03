// Simulação do robô na arena: motores, movimento, colisões, bolas, gangorras e sensores.
// É uma física leve feita sob medida (sem biblioteca), pensada para rodar liso no celular:
// o robô anda em 2D sobre o chão e a altura (rampa, gangorra, lombada) é calculada à parte.

import { TAM, ALTURA_NIVEL, type Arena, type Configuracoes, type ObjetoArena, type Peca, type Robo } from "../tipos";
import { Piso, classificarCor, cantoSala } from "../pista/piso";
import { alturaPiso, objetosDosLadrilhos, DEF } from "../pista/ladrilhos";
import { INFO_PECA, ehSensor, limitesRobo, portasRodas } from "../montagem/pecas";

const RAD = Math.PI / 180;

/** Corpo sólido parado (obstáculo, parede, pilar). */
export type Solido =
  | { tipo: "ret"; x: number; y: number; w: number; h: number; ang: number; altura: number; cor: string; parede?: boolean }
  | { tipo: "circ"; x: number; y: number; r: number; altura: number; cor: string };

export interface Bola {
  x: number; y: number; vx: number; vy: number; r: number; z: number;
  cor: "prata" | "preta" | "azul" | "vermelha" | "amarela";
  /** Presa numa garra ou caçamba: posição relativa ao robô. */
  presa: null | { peca: string; dx: number; dy: number };
  resgatada: boolean;
}

export class Motor {
  potencia = 0;
  vel = 0; // graus por segundo (real)
  graus = 0; // encoder
  alvo: null | { ate: number; sentido: number; fim: () => void } = null;
  constructor(public porta: string, public velMax: number, public ganho = 1) {}
}

type Lombada = Extract<ObjetoArena, { tipo: "lombada" }>;
type Sala = Extract<ObjetoArena, { tipo: "sala" }>;

export interface LeituraSensor { porta: string; tipo: string; texto: string; ativo: boolean; valor: number | string | boolean | number[] }

export interface EventosMundo {
  batida?(): void;
  queda?(): void;
  resgate?(cor: string, area: string): void;
}

export class Mundo {
  piso = new Piso();
  arena!: Arena;
  robo!: Robo;
  config: Configuracoes = { modo: "ideal", indicadores: true, som: true };
  eventos: EventosMundo = {};

  // pose do robô (x, y em cm; ang em radianos, horário)
  x = 0; y = 0; ang = 0;
  z = 0; zVisual = 0; inclinacao = 0; rolagem = 0;
  caindo = 0; // tempo de queda (s); > 0 = caindo
  batendo = false;
  tempo = 0;

  motores = new Map<string, Motor>();
  solidos: Solido[] = [];
  lombadas: Lombada[] = [];
  salas: Sala[] = [];
  bolas: Bola[] = [];
  gangorras = new Map<number, number>();
  gangorraAlvo = new Map<number, number>();

  // atuadores
  garras = new Map<string, { fechada: boolean; anim: number }>();
  bracos = new Map<string, { alto: boolean; anim: number }>();
  servos = new Map<string, { angulo: number; alvo: number }>();
  cacambas = new Map<string, { cheia: Bola[] }>();
  leds = new Map<string, string>();
  ledPlaca = "verde";

  // giroscópio (realidade: deriva lenta)
  private giroZero = 0;
  private deriva = 0;
  private rnd = semente(42);
  private limites = { xmin: -8, xmax: 10, ymin: -8, ymax: 8 };
  private limitesBolas = { xmin: -8, xmax: 10, ymin: -8, ymax: 8 };

  carregarArena(a: Arena) {
    this.arena = a;
    this.piso.desenhar(a);
    this.reiniciar();
  }

  carregarRobo(r: Robo) {
    this.robo = r;
    this.limites = limitesRobo(r);
    this.limitesBolas = limitesRobo(r, true);
    this.criarMotores();
    this.reiniciar();
  }

  private criarMotores() {
    this.motores.clear();
    const rodas = portasRodas(this.robo);
    const ganhos = [1, 0.955, 0.985, 0.97];
    rodas.forEach((p, i) => this.motores.set(p, new Motor(p, 1000, ganhos[i])));
    for (const pc of this.robo.pecas) {
      if (pc.tipo === "motor_medio" || pc.tipo === "garra" || pc.tipo === "braco_garra" || pc.tipo === "cacamba" || pc.tipo === "servo") {
        if (!this.motores.has(pc.porta)) this.motores.set(pc.porta, new Motor(pc.porta, 1500));
      }
    }
  }

  /** Volta tudo para o começo: robô no início, bolas no lugar, motores parados. */
  reiniciar() {
    if (!this.arena) return;
    const a = this.arena;
    this.x = a.inicio.x; this.y = a.inicio.y; this.ang = a.inicio.ang * RAD;
    this.caindo = 0; this.tempo = 0; this.batendo = false;
    this.solidos = []; this.lombadas = []; this.salas = []; this.bolas = [];
    const todos = [...objetosDosLadrilhos(a.ladrilhos, a.colunas), ...a.objetos];
    for (const o of todos) {
      if (o.tipo === "caixa") this.solidos.push({ tipo: "ret", x: o.x, y: o.y, w: o.w, h: o.h, ang: o.ang * RAD, altura: o.altura, cor: o.cor });
      else if (o.tipo === "cilindro") this.solidos.push({ tipo: "circ", x: o.x, y: o.y, r: o.r, altura: o.altura, cor: o.cor });
      else if (o.tipo === "lombada") this.lombadas.push(o);
      else if (o.tipo === "bola") this.bolas.push({ x: o.x, y: o.y, vx: 0, vy: 0, r: o.r, z: 0, cor: o.cor, presa: null, resgatada: false });
      else if (o.tipo === "sala") { this.salas.push(o); this.solidos.push(...paredesDaSala(o)); }
    }
    this.gangorras.clear(); this.gangorraAlvo.clear();
    a.ladrilhos.forEach((l, i) => { if (l && DEF.get(l.t)?.relevo === "gangorra") { this.gangorras.set(i, 1); this.gangorraAlvo.set(i, 1); } });
    for (const m of this.motores.values()) { m.potencia = 0; m.vel = 0; m.graus = 0; m.alvo = null; }
    this.garras.clear(); this.bracos.clear(); this.servos.clear(); this.cacambas.clear(); this.leds.clear();
    if (this.robo) for (const p of this.robo.pecas) {
      if (p.tipo === "garra" || p.tipo === "braco_garra") this.garras.set(p.id, { fechada: false, anim: 0 });
      if (p.tipo === "braco_garra") this.bracos.set(p.id, { alto: false, anim: 0 });
      if (p.tipo === "servo") this.servos.set(p.id, { angulo: 0, alvo: 0 });
      if (p.tipo === "cacamba") this.cacambas.set(p.id, { cheia: [] });
    }
    this.ledPlaca = "verde";
    this.giroZero = this.ang; this.deriva = 0;
    this.rnd = semente(42);
    this.z = this.alturaEm(this.x, this.y);
    this.zVisual = this.z; this.inclinacao = 0; this.rolagem = 0;
  }

  /** Para os motores (ao terminar ou parar o programa). */
  pararMotores() {
    for (const m of this.motores.values()) {
      m.potencia = 0;
      if (this.config.modo === "ideal") m.vel = 0;
      const a = m.alvo; m.alvo = null; a?.fim();
    }
  }

  alturaEm(x: number, y: number) {
    return alturaPiso(this.arena.ladrilhos, this.arena.colunas, this.arena.linhas, x, y, this.gangorras);
  }

  // ------------------------------------------------------------------ passo de física
  passo(dt: number) {
    this.tempo += dt;
    const real = this.config.modo === "realidade";
    if (real) this.deriva += dt * 0.15 * RAD; // giroscópio de verdade "escorrega" devagar

    for (const m of this.motores.values()) {
      const alvoVel = (Math.max(-100, Math.min(100, m.potencia)) / 100) * m.velMax * (real ? m.ganho : 1);
      if (real) m.vel += (alvoVel - m.vel) * (1 - Math.exp(-dt / 0.12));
      else m.vel = alvoVel;
      const antes = m.graus;
      m.graus += m.vel * dt;
      if (m.alvo) {
        const passou = m.alvo.sentido > 0 ? m.graus >= m.alvo.ate : m.graus <= m.alvo.ate;
        if (passou) {
          if (!real) m.graus = m.alvo.ate; else void antes;
          m.potencia = 0;
          if (!real) m.vel = 0;
          const fim = m.alvo.fim; m.alvo = null; fim();
        }
      }
    }

    this.animarAtuadores(dt);
    this.animarGangorras(dt);

    if (this.caindo > 0) {
      this.caindo += dt;
      this.zVisual -= dt * 60 * this.caindo;
      if (this.caindo > 1.0) this.reiniciarPose();
      this.passoBolas(dt);
      return;
    }

    this.moverRobo(dt);
    this.passoBolas(dt);
    this.verificarResgates();
  }

  private reiniciarPose() {
    const a = this.arena;
    this.x = a.inicio.x; this.y = a.inicio.y; this.ang = a.inicio.ang * RAD;
    this.caindo = 0; this.giroZero = this.ang;
    this.z = this.alturaEm(this.x, this.y); this.zVisual = this.z;
    for (const g of this.garras.values()) void g;
    for (const b of this.bolas) if (b.presa) { b.presa = null; }
  }

  private velRoda(porta: string) {
    const m = this.motores.get(porta);
    if (!m) return 0;
    return (m.vel / 360) * Math.PI * this.robo.roda; // cm/s
  }

  private moverRobo(dt: number) {
    const r = this.robo;
    const real = this.config.modo === "realidade";
    let vx = 0, vy = 0, w = 0;
    const pr = portasRodas(r);
    if (r.chassi === "omni") {
      const a = this.velRoda(pr[0]), b = this.velRoda(pr[1]), c = this.velRoda(pr[2]), d = this.velRoda(pr[3]);
      const k = (r.largura + r.comprimento * 0.6) / 2;
      vx = (a + b + c + d) / 4;
      vy = (a - b - c + d) / 4;
      w = (a - b + c - d) / (4 * k);
    } else {
      const vl = this.velRoda(pr[0]), vr = this.velRoda(pr[1]);
      vx = (vl + vr) / 2;
      w = (vl - vr) / r.largura;
      if (real && r.chassi !== "dif2") w *= 0.88; // pneus arrastam de lado ao girar
    }
    // na rampa o robô perde um pouco de velocidade subindo e ganha descendo
    if (real) vx *= 1 - Math.sin(this.inclinacao) * 0.25;

    const novoAng = this.ang + w * dt;
    const c = Math.cos(this.ang), s = Math.sin(this.ang);
    const nx = this.x + (c * vx - s * vy) * dt;
    const ny = this.y + (s * vx + c * vy) * dt;

    this.batendo = false;
    const tentativas: [number, number, number][] = [[nx, ny, novoAng], [nx, ny, this.ang], [this.x, this.y, novoAng]];
    let ok = false;
    for (const [tx, ty, ta] of tentativas) {
      if (this.livre(tx, ty, ta)) {
        if (tx !== nx || ty !== ny || ta !== novoAng) this.batendo = true;
        this.x = tx; this.y = ty; this.ang = ta; ok = true; break;
      }
    }
    if (!ok) this.batendo = true;
    if (this.batendo && (Math.abs(vx) > 1 || Math.abs(w) > 0.1)) this.eventos.batida?.();

    // altura, inclinação e queda
    const chao = this.alturaEm(this.x, this.y);
    if (!isFinite(chao) || chao < this.z - 4) {
      this.caindo = 0.001;
      this.eventos.queda?.();
      return;
    }
    this.z = chao;
    const L = this.limites;
    const pf = this.local(L.xmax - 2, 0), pt = this.local(L.xmin + 2, 0);
    const hf = this.alturaEm(pf[0], pf[1]), ht = this.alturaEm(pt[0], pt[1]);
    const alvoInc = isFinite(hf) && isFinite(ht) ? Math.atan2(hf - ht, L.xmax - L.xmin - 4) : 0;
    const pe = this.local(0, -r.largura / 2), pd = this.local(0, r.largura / 2);
    const he = this.alturaEm(pe[0], pe[1]), hd = this.alturaEm(pd[0], pd[1]);
    const alvoRol = isFinite(he) && isFinite(hd) ? Math.atan2(he - hd, r.largura) : 0;
    const suave = 1 - Math.exp(-dt / 0.06);
    this.inclinacao += (alvoInc - this.inclinacao) * suave;
    this.rolagem += (alvoRol - this.rolagem) * suave;
    let lomb = 0;
    for (const lb of this.lombadas) {
      for (const p of [pe, pd]) if (dentroRet(p[0], p[1], lb.x, lb.y, lb.w, lb.h, lb.ang * RAD)) lomb = Math.max(lomb, 0.9);
    }
    const zAlvo = this.z + lomb;
    this.zVisual += (zAlvo - this.zVisual) * suave;
  }

  /** Converte um ponto do robô (x para a frente, y para a direita) para a arena. */
  local(lx: number, ly: number, px = this.x, py = this.y, a = this.ang): [number, number] {
    const c = Math.cos(a), s = Math.sin(a);
    return [px + c * lx - s * ly, py + s * lx + c * ly];
  }

  /** O robô cabe nessa posição? (sem bater em sólidos nem em degraus altos) */
  private livre(px: number, py: number, a: number): boolean {
    const L = this.limites;
    const cx = (L.xmin + L.xmax) / 2, cy = (L.ymin + L.ymax) / 2;
    const [rx, ry] = this.local(cx, cy, px, py, a);
    const rw = L.xmax - L.xmin, rh = L.ymax - L.ymin;
    for (const s of this.solidos) {
      if (s.altura < 1.5) continue;
      if (s.tipo === "ret" ? retRet(rx, ry, rw, rh, a, s.x, s.y, s.w, s.h, s.ang) : retCirc(rx, ry, rw, rh, a, s.x, s.y, s.r)) return false;
    }
    // degraus: cantos não podem estar muito acima do centro (parede de ladrilho elevado)
    const hc = this.alturaEm(px, py);
    for (const [lx, ly] of [[L.xmax, L.ymin], [L.xmax, L.ymax], [L.xmin, L.ymin], [L.xmin, L.ymax]]) {
      const [qx, qy] = this.local(lx, ly, px, py, a);
      const h = this.alturaEm(qx, qy);
      if (isFinite(h) && isFinite(hc) && h - hc > 6.5) return false;
    }
    return true;
  }

  // ------------------------------------------------------------------ atuadores
  private animarAtuadores(dt: number) {
    for (const g of this.garras.values()) g.anim += ((g.fechada ? 1 : 0) - g.anim) * Math.min(1, dt * 8);
    for (const b of this.bracos.values()) b.anim += ((b.alto ? 1 : 0) - b.anim) * Math.min(1, dt * 5);
    for (const s of this.servos.values()) {
      const passo = 240 * dt; // graus por segundo
      s.angulo += Math.max(-passo, Math.min(passo, s.alvo - s.angulo));
    }
  }

  private animarGangorras(dt: number) {
    if (!this.gangorras.size) return;
    const a = this.arena;
    const ci = Math.floor(this.x / TAM), ri = Math.floor(this.y / TAM);
    const idx = ri * a.colunas + ci;
    if (this.gangorras.has(idx) && this.caindo === 0) {
      const l = a.ladrilhos[idx]!;
      // em que metade da gangorra está o centro do robô? (coordenada local "v")
      const dx = this.x - ci * TAM - TAM / 2, dy = this.y - ri * TAM - TAM / 2;
      let [u, v] = [dx, dy];
      for (let k = 0; k < ((4 - l.r) % 4); k++) [u, v] = [-v, u];
      void u;
      if (Math.abs(v) > 1.5) this.gangorraAlvo.set(idx, v < 0 ? -1 : 1);
    }
    for (const [i, alvo] of this.gangorraAlvo) {
      const atual = this.gangorras.get(i)!;
      this.gangorras.set(i, atual + Math.max(-dt * 3, Math.min(dt * 3, alvo - atual)));
    }
  }

  pecaDaPorta(porta: string): Peca | undefined {
    return this.robo.pecas.find((p) => p.porta === porta);
  }

  posPeca(p: Peca, frente = 0): [number, number] {
    const d = dirLocal(p.dir);
    return this.local(p.x + Math.cos(d) * frente, p.y + Math.sin(d) * frente);
  }

  fecharGarra(p: Peca) {
    const g = this.garras.get(p.id);
    if (!g) return;
    g.fechada = true;
    if (this.bolas.some((b) => b.presa?.peca === p.id)) return;
    const [gx, gy] = this.posPeca(p, 3);
    const alvo = this.bolas.filter((b) => !b.presa && !b.resgatada && Math.hypot(b.x - gx, b.y - gy) < 4.5)
      .sort((a, b) => Math.hypot(a.x - gx, a.y - gy) - Math.hypot(b.x - gx, b.y - gy))[0];
    if (alvo) { alvo.presa = { peca: p.id, dx: p.x + 3, dy: p.y }; alvo.vx = alvo.vy = 0; }
  }

  abrirGarra(p: Peca) {
    const g = this.garras.get(p.id);
    if (!g) return;
    g.fechada = false;
    for (const b of this.bolas) if (b.presa?.peca === p.id) { b.presa = null; b.z = 0; }
  }

  coletarCacamba(p: Peca) {
    const c = this.cacambas.get(p.id);
    if (!c) return 0;
    const [gx, gy] = this.posPeca(p, 4);
    for (const b of this.bolas) {
      if (c.cheia.length >= 3) break;
      if (!b.presa && !b.resgatada && Math.hypot(b.x - gx, b.y - gy) < 6) {
        b.presa = { peca: p.id, dx: p.x - 2 - c.cheia.length * 1.5, dy: p.y + (c.cheia.length - 1) * 2.5 };
        c.cheia.push(b);
      }
    }
    return c.cheia.length;
  }

  despejarCacamba(p: Peca) {
    const c = this.cacambas.get(p.id);
    if (!c) return;
    c.cheia.forEach((b, i) => {
      b.presa = null; b.z = 0;
      const [bx, by] = this.posPeca(p, 6 + i * 1.5);
      b.x = bx; b.y = by + (i - 1) * 2;
      const [fx, fy] = this.local(1, 0); b.vx = (fx - this.x) * 8; b.vy = (fy - this.y) * 8;
    });
    c.cheia = [];
  }

  // ------------------------------------------------------------------ bolas
  private passoBolas(dt: number) {
    const L = this.limitesBolas;
    const cx = (L.xmin + L.xmax) / 2, cy = (L.ymin + L.ymax) / 2;
    const [rx, ry] = this.local(cx, cy);
    const rw = L.xmax - L.xmin, rh = L.ymax - L.ymin;
    for (const b of this.bolas) {
      if (b.presa) {
        const [bx, by] = this.local(b.presa.dx, b.presa.dy);
        b.x = bx; b.y = by; b.z = this.zVisual + 1.5;
        continue;
      }
      if (b.resgatada) continue;
      const atr = Math.exp(-dt * 1.6);
      b.vx *= atr; b.vy *= atr;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.z = Math.max(0, this.alturaEm(b.x, b.y));
      if (!isFinite(b.z)) b.z = 0;
      // empurrão do robô
      if (this.caindo === 0) {
        const sep = sepRetCirc(rx, ry, rw, rh, this.ang, b.x, b.y, b.r);
        if (sep) {
          b.x += sep[0]; b.y += sep[1];
          const n = Math.hypot(sep[0], sep[1]) || 1;
          const empurra = 25;
          b.vx += (sep[0] / n) * empurra * dt * 10; b.vy += (sep[1] / n) * empurra * dt * 10;
        }
      }
      for (const s of this.solidos) {
        const sep = s.tipo === "ret" ? sepRetCirc(s.x, s.y, s.w, s.h, s.ang, b.x, b.y, b.r) : sepCircCirc(s.x, s.y, s.r, b.x, b.y, b.r);
        if (sep) {
          b.x += sep[0]; b.y += sep[1];
          const n = Math.hypot(sep[0], sep[1]) || 1, nx = sep[0] / n, ny = sep[1] / n;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
        }
      }
      for (const o of this.bolas) {
        if (o === b || o.presa || o.resgatada) continue;
        const sep = sepCircCirc(o.x, o.y, o.r, b.x, b.y, b.r);
        if (sep) { b.x += sep[0] / 2; b.y += sep[1] / 2; o.x -= sep[0] / 2; o.y -= sep[1] / 2; }
      }
      // fora da arena: volta para dentro (não queremos caçar bolas no chão da sala de aula)
      const W = this.arena.colunas * TAM, H = this.arena.linhas * TAM;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.4; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.4; }
    }
  }

  private verificarResgates() {
    for (const s of this.salas) for (const a of s.areas) {
      const [cx, cy, sx, sy] = cantoSala(s, a.canto);
      for (const b of this.bolas) {
        if (b.presa || b.resgatada || Math.hypot(b.vx, b.vy) > 3) continue;
        const u = (b.x - cx) * sx, v = (b.y - cy) * sy;
        if (u >= b.r * 0.5 && v >= b.r * 0.5 && u + v <= 30 - b.r) {
          b.resgatada = true;
          this.eventos.resgate?.(b.cor, a.cor);
        }
      }
    }
  }

  // ------------------------------------------------------------------ sensores
  private ruido(amp: number) {
    if (this.config.modo !== "realidade") return 0;
    return (this.rnd() + this.rnd() + this.rnd() - 1.5) * amp;
  }

  /** Cor e luz no chão embaixo de um ponto. Cada ponto da mancha "vota" na cor;
   *  a luz é a média (na borda da linha o valor fica no meio, como no sensor real). */
  lerChao(px: number, py: number) {
    const real = this.config.modo === "realidade";
    const pts = this.piso.amostras(px + this.ruido(0.3), py + this.ruido(0.3), real ? 0.8 : 0.45);
    const votos = new Map<string, number>();
    let luz = 0, r = 0, g = 0, b = 0;
    for (const [pr, pg, pb, pa] of pts) {
      const nome = classificarCor(pr, pg, pb, pa);
      votos.set(nome, (votos.get(nome) ?? 0) + 1);
      luz += nome === "prata" ? 100 : pa < 128 ? 0 : ((0.2126 * pr + 0.7152 * pg + 0.0722 * pb) / 255) * 95;
      r += pr; g += pg; b += pb;
    }
    const n = pts.length;
    let nome = "nenhuma", mais = 0;
    for (const [k, v] of votos) if (v > mais || (v === mais && k === classificarCor(...pts[0]))) { mais = v; nome = k; }
    luz = Math.max(0, Math.min(100, luz / n + this.ruido(4)));
    const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v / n + this.ruido(10))));
    return { cor: nome, luz: Math.round(luz), r: cl(r), g: cl(g), b: cl(b) };
  }

  /**
   * Leitura infravermelha (sensores de refletância e seguidor de linha): o preto absorve o IR,
   * o branco e as cores refletem. Por isso o vermelho e o verde parecem "claros" para o IR.
   */
  lerIR(px: number, py: number): number {
    const real = this.config.modo === "realidade";
    const pts = this.piso.amostras(px + this.ruido(0.3), py + this.ruido(0.3), real ? 0.8 : 0.45);
    let soma = 0;
    for (const [r, g, b, a] of pts) {
      const nome = classificarCor(r, g, b, a);
      soma += a < 128 ? 0 : nome === "preto" ? 6 : nome === "prata" ? 100 : nome === "branco" ? 92 : 78;
    }
    return Math.round(Math.max(0, Math.min(100, soma / pts.length + this.ruido(4))));
  }

  /** Distância (cm) de um raio até o primeiro sólido ou bola. */
  raio(ox: number, oy: number, ang: number, alcance: number, alturaSensor: number): number {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let melhor = alcance;
    for (const s of this.solidos) {
      if (s.altura + 3 < alturaSensor) continue;
      const t = s.tipo === "ret" ? raioRet(ox, oy, dx, dy, s) : raioCirc(ox, oy, dx, dy, s.x, s.y, s.r);
      if (t !== null && t < melhor) melhor = t;
    }
    for (const b of this.bolas) {
      if (b.presa || b.resgatada || b.r * 2 + 3 < alturaSensor) continue;
      const t = raioCirc(ox, oy, dx, dy, b.x, b.y, b.r);
      if (t !== null && t < melhor) melhor = t;
    }
    return melhor;
  }

  /** Lê o sensor de uma peça. Devolve o valor "cru" usado pelas funções do aluno. */
  lerSensor(p: Peca): LeituraSensor {
    const info = INFO_PECA[p.tipo];
    const base = { porta: p.porta, tipo: p.tipo };
    const angSensor = this.ang + dirLocal(p.dir);
    const [sx, sy] = this.posPeca(p);
    switch (p.tipo) {
      case "cor": {
        const l = this.lerChao(sx, sy);
        return { ...base, texto: `${l.cor} · luz ${l.luz}`, ativo: l.cor !== "branco" && l.cor !== "nenhuma", valor: l.cor };
      }
      case "ir": {
        const v = this.lerIR(sx, sy);
        return { ...base, texto: `luz ${v}`, ativo: v < 45, valor: v };
      }
      case "linha": {
        // módulo digital: o "potenciômetro" de cada sensor fica um pouco diferente no modo realidade
        const limiar = 45 + (this.config.modo === "realidade" ? ((p.porta.charCodeAt(0) * 37) % 13) - 6 : 0);
        const claro = this.lerIR(sx, sy) >= limiar;
        return { ...base, texto: claro ? "verdadeiro" : "falso", ativo: claro, valor: claro };
      }
      case "barra": {
        const n = p.n ?? 5, esp = n >= 8 ? 0.95 : 1.25;
        const v: number[] = [];
        for (let i = 0; i < n; i++) {
          const off = (i - (n - 1) / 2) * esp;
          const [qx, qy] = this.local(p.x, p.y + off);
          v.push(this.lerIR(qx, qy));
        }
        return { ...base, texto: v.map((x) => (x < 45 ? "#" : "·")).join(""), ativo: v.some((x) => x < 45), valor: v };
      }
      case "ultrassom": {
        let d = 255;
        for (const da of [-15, -7, 0, 7, 15]) d = Math.min(d, this.raio(sx, sy, angSensor + da * RAD, 250, 5));
        d = d >= 250 ? 255 : Math.max(3, d + this.ruido(1.2));
        if (this.config.modo === "realidade" && this.rnd() < 0.01) d = 255; // eco perdido
        return { ...base, texto: `${Math.round(d)} cm`, ativo: d < 30, valor: Math.round(d * 10) / 10 };
      }
      case "ir_dist": {
        let d = this.raio(sx, sy, angSensor, 80, 5);
        d = d >= 80 ? 100 : Math.max(4, d + this.ruido(0.8));
        return { ...base, texto: `${Math.round(d)} cm`, ativo: d < 20, valor: Math.round(d * 10) / 10 };
      }
      case "obstaculo": {
        const d = this.raio(sx, sy, angSensor, 12, 4);
        const sim = d < 12 + this.ruido(1);
        return { ...base, texto: sim ? "obstáculo!" : "livre", ativo: sim, valor: sim };
      }
      case "toque": {
        const [qx, qy] = this.posPeca(p, 1.6);
        const sim = this.batendoEm(qx, qy);
        return { ...base, texto: sim ? "apertado" : "solto", ativo: sim, valor: sim };
      }
      case "giro": {
        const g = ((this.ang - this.giroZero + this.deriva) / RAD) + this.ruido(0.4);
        return { ...base, texto: `${Math.round(g)}°`, ativo: false, valor: Math.round(g * 10) / 10 };
      }
      case "bussola": {
        let b = (this.ang / RAD + 90 + this.ruido(2)) % 360;
        if (b < 0) b += 360;
        return { ...base, texto: `${Math.round(b)}°`, ativo: false, valor: Math.round(b) };
      }
      default:
        return { ...base, texto: info?.nome ?? p.tipo, ativo: false, valor: 0 };
    }
  }

  zerarGiro() { this.giroZero = this.ang; this.deriva = 0; }

  private batendoEm(x: number, y: number) {
    for (const s of this.solidos) {
      if (s.tipo === "ret" ? dentroRet(x, y, s.x, s.y, s.w + 0.6, s.h + 0.6, s.ang) : Math.hypot(x - s.x, y - s.y) < s.r + 0.3) return true;
    }
    for (const b of this.bolas) if (!b.presa && !b.resgatada && Math.hypot(x - b.x, y - b.y) < b.r + 0.3) return true;
    return false;
  }

  leituras(): LeituraSensor[] {
    if (!this.robo) return [];
    return this.robo.pecas.filter((p) => ehSensor(p.tipo)).map((p) => this.lerSensor(p));
  }
}

// ==================================================================== geometria

export function dirLocal(d: Peca["dir"]): number {
  return d === "direita" ? Math.PI / 2 : d === "esquerda" ? -Math.PI / 2 : d === "tras" ? Math.PI : 0;
}

export function paredesDaSala(s: Sala): Solido[] {
  const E = 2, ALT = 10, PORTA = 26;
  const out: Solido[] = [];
  const parede = (x: number, y: number, w: number, h: number) => out.push({ tipo: "ret", x: x + w / 2, y: y + h / 2, w, h, ang: 0, altura: ALT, cor: "#e9e6df", parede: true });
  const lados: Sala["entrada"]["lado"][] = ["cima", "baixo", "esquerda", "direita"];
  for (const lado of lados) {
    const horizontal = lado === "cima" || lado === "baixo";
    const comp = horizontal ? s.w : s.h;
    const aberturas = [s.entrada, s.saida].filter((p): p is Sala["entrada"] => !!p && p.lado === lado).map((p) => p.pos).sort((a, b) => a - b);
    let ini = -E;
    const trechos: [number, number][] = [];
    for (const pos of aberturas) { trechos.push([ini, pos - PORTA / 2]); ini = pos + PORTA / 2; }
    trechos.push([ini, comp + E]);
    for (const [a, b] of trechos) {
      if (b - a < 0.5) continue;
      if (lado === "cima") parede(s.x + a, s.y - E, b - a, E);
      else if (lado === "baixo") parede(s.x + a, s.y + s.h, b - a, E);
      else if (lado === "esquerda") parede(s.x - E, s.y + a, E, b - a);
      else parede(s.x + s.w, s.y + a, E, b - a);
    }
  }
  return out;
}

function dentroRet(px: number, py: number, cx: number, cy: number, w: number, h: number, a: number) {
  const c = Math.cos(-a), s = Math.sin(-a);
  const dx = px - cx, dy = py - cy;
  const lx = c * dx - s * dy, ly = s * dx + c * dy;
  return Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2;
}

function eixos(a: number): [number, number][] { return [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]]; }

/** Colisão entre dois retângulos girados (teorema do eixo separador). */
function retRet(ax: number, ay: number, aw: number, ah: number, aa: number, bx: number, by: number, bw: number, bh: number, ba: number) {
  const ea = eixos(aa), eb = eixos(ba);
  const dx = bx - ax, dy = by - ay;
  for (const [nx, ny] of [...ea, ...eb]) {
    const ra = Math.abs(ea[0][0] * nx + ea[0][1] * ny) * aw / 2 + Math.abs(ea[1][0] * nx + ea[1][1] * ny) * ah / 2;
    const rb = Math.abs(eb[0][0] * nx + eb[0][1] * ny) * bw / 2 + Math.abs(eb[1][0] * nx + eb[1][1] * ny) * bh / 2;
    if (Math.abs(dx * nx + dy * ny) > ra + rb) return false;
  }
  return true;
}

function retCirc(rx: number, ry: number, rw: number, rh: number, ra: number, cx: number, cy: number, r: number) {
  return sepRetCirc(rx, ry, rw, rh, ra, cx, cy, r) !== null;
}

/** Quanto mover o círculo para sair do retângulo (ou null se não encostam). */
function sepRetCirc(rx: number, ry: number, rw: number, rh: number, ra: number, cx: number, cy: number, r: number): [number, number] | null {
  const c = Math.cos(-ra), s = Math.sin(-ra);
  const dx = cx - rx, dy = cy - ry;
  const lx = c * dx - s * dy, ly = s * dx + c * dy;
  const qx = Math.max(-rw / 2, Math.min(rw / 2, lx)), qy = Math.max(-rh / 2, Math.min(rh / 2, ly));
  let ex = lx - qx, ey = ly - qy;
  let d = Math.hypot(ex, ey);
  let pen: number;
  if (d === 0) {
    // centro dentro do retângulo: sai pelo lado mais perto
    const px = rw / 2 - Math.abs(lx), py = rh / 2 - Math.abs(ly);
    if (px < py) { ex = Math.sign(lx) || 1; ey = 0; pen = px + r; } else { ex = 0; ey = Math.sign(ly) || 1; pen = py + r; }
    d = 1;
  } else {
    if (d >= r) return null;
    pen = r - d;
  }
  const nx = ex / d, ny = ey / d;
  // volta para o mundo
  const c2 = Math.cos(ra), s2 = Math.sin(ra);
  return [(c2 * nx - s2 * ny) * pen, (s2 * nx + c2 * ny) * pen];
}

function sepCircCirc(ax: number, ay: number, ar: number, bx: number, by: number, br: number): [number, number] | null {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
  if (d >= ar + br) return null;
  if (d === 0) return [ar + br, 0];
  const pen = ar + br - d;
  return [(dx / d) * pen, (dy / d) * pen];
}

function raioCirc(ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number): number | null {
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t >= 0) return t;
  return c < 0 ? 0 : null;
}

function raioRet(ox: number, oy: number, dx: number, dy: number, s: Extract<Solido, { tipo: "ret" }>): number | null {
  const c = Math.cos(-s.ang), sn = Math.sin(-s.ang);
  const lx = c * (ox - s.x) - sn * (oy - s.y), ly = sn * (ox - s.x) + c * (oy - s.y);
  const ldx = c * dx - sn * dy, ldy = sn * dx + c * dy;
  let tmin = -Infinity, tmax = Infinity;
  for (const [o, d, h] of [[lx, ldx, s.w / 2], [ly, ldy, s.h / 2]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(o) > h) return null; continue; }
    let t1 = (-h - o) / d, t2 = (h - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return Math.max(0, tmin);
}

/** Sorteio previsível (mesma semente = mesmo "ruído" a cada execução). */
function semente(s: number) {
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export { ALTURA_NIVEL };
