// Montagem do robô: vista de cima com grade de furos (1 cm). O aluno toca numa peça da
// paleta e depois no robô para colocar; toca numa peça colocada para ajustar ou arrastar.
// Na tela a frente do robô aponta para CIMA.

import type { DirecaoPeca, Peca, Robo, TipoPeca } from "../tipos";
import {
  INFO_PECA, ORDEM_PECAS, NOMES_CHASSI, PORTAS_MOTOR, PORTAS_SENSOR, ehSensor, massaRobo, novaPeca, portasRodas, retChassi,
} from "./pecas";

const NOME_DIR: Record<DirecaoPeca, string> = { frente: "Frente", tras: "Trás", esquerda: "Esquerda", direita: "Direita", baixo: "Para o chão" };

export class EditorMontagem {
  private cv: HTMLCanvasElement;
  private escala = 10;
  private centro = { x: 0, y: 0 };
  private colocando: TipoPeca | null = null;
  private selecionada: string | null = null;
  private arrasto: { id: string; dx: number; dy: number; moveu: boolean } | null = null;

  constructor(private raiz: HTMLElement, private robo: Robo, private aoMudar: (r: Robo) => void) {
    raiz.innerHTML = `
      <div class="montar-vista">
        <canvas class="cv-robo" aria-label="Robô visto de cima"></canvas>
        <div class="montar-dica"></div>
        <div class="montar-info"></div>
      </div>
      <div class="montar-lado">
        <section class="cartao props" hidden></section>
        <section class="cartao">
          <h3>Peças <small>toque numa peça e depois no robô</small></h3>
          <div class="paleta"></div>
        </section>
        <section class="cartao">
          <h3>Chassi</h3>
          <label class="campo">Tipo
            <select data-c="chassi">${Object.entries(NOMES_CHASSI).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
          </label>
          ${deslizador("largura", "Distância entre rodas", 10, 22, 0.5)}
          ${deslizador("comprimento", "Comprimento", 12, 26, 0.5)}
          ${deslizador("roda", "Diâmetro da roda", 4, 8.2, 0.2)}
        </section>
        <section class="cartao">
          <h3>Portas da EV42</h3>
          <div class="mapa-portas"></div>
        </section>
      </div>`;
    this.cv = raiz.querySelector(".cv-robo")!;
    this.montarPaleta();
    this.ligarControles();
    this.ligarCanvas();
    new ResizeObserver(() => this.desenhar()).observe(this.cv.parentElement!);
    this.atualizarTudo();
  }

  definirRobo(r: Robo) {
    this.robo = r;
    this.selecionada = null;
    this.atualizarTudo();
  }

  /** Imagem da montagem (para o relatório). */
  foto(): string {
    return this.cv.toDataURL("image/png");
  }

  private mudou() {
    this.aoMudar(this.robo);
    this.atualizarTudo();
  }

  private atualizarTudo() {
    const q = (s: string) => this.raiz.querySelector(s) as HTMLInputElement;
    q('[data-c="chassi"]').value = this.robo.chassi;
    for (const k of ["largura", "comprimento", "roda"] as const) {
      q(`[data-c="${k}"]`).value = String(this.robo[k]);
      (this.raiz.querySelector(`[data-v="${k}"]`) as HTMLElement).textContent = `${this.robo[k].toFixed(1).replace(".", ",")} cm`;
    }
    this.mostrarPropriedades();
    this.mostrarPortas();
    this.desenhar();
    const info = this.raiz.querySelector(".montar-info") as HTMLElement;
    info.textContent = `${this.robo.pecas.length} peças · ${(massaRobo(this.robo) / 1000).toFixed(2).replace(".", ",")} kg`;
    const dica = this.raiz.querySelector(".montar-dica") as HTMLElement;
    dica.textContent = this.colocando ? `Toque no robô para colocar: ${INFO_PECA[this.colocando].nome}` : "";
    dica.hidden = !this.colocando;
    this.raiz.querySelectorAll<HTMLButtonElement>(".paleta button").forEach((b) => b.classList.toggle("ativo", b.dataset.t === this.colocando));
  }

  private montarPaleta() {
    const pal = this.raiz.querySelector(".paleta")!;
    const grupos: [string, string][] = [["sensor", "Sensores"], ["atuador", "Atuadores"], ["estrutura", "Estrutura"]];
    for (const [g, titulo] of grupos) {
      const h = document.createElement("div");
      h.className = "paleta-grupo";
      h.textContent = titulo;
      pal.appendChild(h);
      for (const t of ORDEM_PECAS.filter((t) => INFO_PECA[t].grupo === g)) {
        const i = INFO_PECA[t];
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.t = t;
        b.className = "peca-btn";
        b.title = i.dica;
        b.innerHTML = `<span class="peca-ico" style="--c:${i.cor}"></span><span></span>`;
        (b.querySelector(".peca-ico") as HTMLElement).textContent = i.icone;
        (b.lastElementChild as HTMLElement).textContent = i.nome;
        b.onclick = () => {
          this.colocando = this.colocando === t ? null : t;
          this.selecionada = null;
          this.atualizarTudo();
        };
        pal.appendChild(b);
      }
    }
  }

  private ligarControles() {
    const sel = this.raiz.querySelector('[data-c="chassi"]') as HTMLSelectElement;
    sel.onchange = () => {
      const antes = portasRodas(this.robo);
      this.robo.chassi = sel.value as Robo["chassi"];
      // peças que estavam nas portas que agora são das rodas trocam de porta
      const rodas = portasRodas(this.robo);
      for (const p of this.robo.pecas) {
        if (rodas.includes(p.porta) && !antes.includes(p.porta)) {
          const usadas = new Set([...this.robo.pecas.map((x) => x.porta), ...rodas]);
          p.porta = PORTAS_MOTOR.find((x) => !usadas.has(x)) ?? "";
        }
      }
      this.mudou();
    };
    for (const k of ["largura", "comprimento", "roda"] as const) {
      const inp = this.raiz.querySelector(`[data-c="${k}"]`) as HTMLInputElement;
      inp.oninput = () => { this.robo[k] = Number(inp.value); this.mudou(); };
    }
  }

  // ------------------------------------------------------------------ canvas
  private paraTela(x: number, y: number): [number, number] {
    return [this.centro.x + y * this.escala, this.centro.y - x * this.escala];
  }
  private paraRobo(px: number, py: number): [number, number] {
    return [(this.centro.y - py) / this.escala, (px - this.centro.x) / this.escala];
  }

  private ligarCanvas() {
    const pos = (e: PointerEvent) => {
      const r = this.cv.getBoundingClientRect();
      return this.paraRobo(e.clientX - r.left, e.clientY - r.top);
    };
    this.cv.addEventListener("pointerdown", (e) => {
      const [x, y] = pos(e);
      if (this.colocando) {
        const [sx, sy] = this.limitar(snap(x), snap(y));
        const p = novaPeca(this.robo, this.colocando, sx, sy);
        this.robo.pecas.push(p);
        this.selecionada = p.id;
        this.colocando = null;
        this.mudou();
        return;
      }
      const alvo = this.pecaEm(x, y);
      this.selecionada = alvo?.id ?? null;
      if (alvo) {
        this.arrasto = { id: alvo.id, dx: alvo.x - x, dy: alvo.y - y, moveu: false };
        this.cv.setPointerCapture(e.pointerId);
      }
      this.atualizarTudo();
    });
    this.cv.addEventListener("pointermove", (e) => {
      if (!this.arrasto) return;
      const [x, y] = pos(e);
      const p = this.robo.pecas.find((q) => q.id === this.arrasto!.id);
      if (!p) return;
      const [nx, ny] = this.limitar(snap(x + this.arrasto.dx), snap(y + this.arrasto.dy));
      if (nx !== p.x || ny !== p.y) { p.x = nx; p.y = ny; this.arrasto.moveu = true; this.desenhar(); }
    });
    const soltar = () => { if (this.arrasto?.moveu) this.mudou(); this.arrasto = null; };
    this.cv.addEventListener("pointerup", soltar);
    this.cv.addEventListener("pointercancel", soltar);
  }

  private limitar(x: number, y: number): [number, number] {
    const c = retChassi(this.robo);
    const ly = this.robo.largura / 2 + 5;
    return [Math.max(c.xmin - 4, Math.min(c.xmax + 6, x)), Math.max(-ly, Math.min(ly, y))];
  }

  private pecaEm(x: number, y: number): Peca | undefined {
    // a mais recente fica por cima
    for (let i = this.robo.pecas.length - 1; i >= 0; i--) {
      const p = this.robo.pecas[i];
      const inf = INFO_PECA[p.tipo];
      const [w, h] = tamanhoNaTela(p, inf.w, inf.h);
      if (Math.abs(x - p.x) <= Math.max(1.2, h / 2) + 0.4 && Math.abs(y - p.y) <= Math.max(1.2, w / 2) + 0.4) return p;
    }
    return undefined;
  }

  desenhar() {
    const cv = this.cv, pai = cv.parentElement!;
    const dpr = Math.min(devicePixelRatio, 2);
    const W = pai.clientWidth, H = pai.clientHeight;
    if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const c = cv.getContext("2d")!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = this.robo, ch = retChassi(r);
    // cabe o robô com folga (36 x 40 cm)
    this.escala = Math.min(W / (r.largura + 14), H / (r.comprimento + 16));
    this.centro = { x: W / 2, y: H / 2 + ((ch.xmax + ch.xmin) / 2) * this.escala };
    const E = this.escala;
    c.clearRect(0, 0, W, H);

    // grade de furos
    c.fillStyle = "rgba(201,182,255,0.10)";
    for (let gx = -20; gx <= 20; gx++) for (let gy = -20; gy <= 20; gy++) {
      const [px, py] = this.paraTela(gx, gy);
      if (px < 0 || py < 0 || px > W || py > H) continue;
      c.fillRect(px - 0.75, py - 0.75, 1.5, 1.5);
    }
    // seta da frente
    const [fx, fy] = this.paraTela(ch.xmax + 6.5, 0);
    c.fillStyle = "rgba(143,214,81,0.85)";
    c.font = `700 ${Math.max(11, E * 1.2)}px "Baloo 2", system-ui`;
    c.textAlign = "center";
    c.fillText("▲ FRENTE", fx, fy);

    // rodas
    const raio = r.roda / 2;
    const roda = (x: number, y: number, comp = r.roda) => {
      const [px, py] = this.paraTela(x, y);
      c.fillStyle = "#2a2d33";
      arred(c, px - 1.1 * E, py - (comp / 2) * E, 2.2 * E, comp * E, 0.5 * E);
      c.fill();
      c.fillStyle = "#8fd651";
      c.fillRect(px - 1.15 * E, py - 0.3 * E, 2.3 * E, 0.6 * E);
    };
    const zr = r.largura / 2;
    if (r.chassi === "dif2") { roda(0, -zr); roda(0, zr); }
    else if (r.chassi === "esteira") { roda((ch.xmin + ch.xmax) / 2, -zr, ch.xmax - ch.xmin); roda((ch.xmin + ch.xmax) / 2, zr, ch.xmax - ch.xmin); }
    else { for (const x of [ch.xmax - raio - 0.5, ch.xmin + raio + 0.5]) { roda(x, -zr); roda(x, zr); } }

    // chassi
    const [x0, y0] = this.paraTela(ch.xmax, ch.ymin);
    c.fillStyle = "#23404f";
    arred(c, x0, y0, (ch.ymax - ch.ymin) * E, (ch.xmax - ch.xmin) * E, 0.8 * E);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.13)";
    for (let gx = Math.ceil(ch.xmin + 0.5); gx <= ch.xmax - 0.5; gx++) for (let gy = Math.ceil(ch.ymin + 0.5); gy <= ch.ymax - 0.5; gy++) {
      const [px, py] = this.paraTela(gx, gy);
      c.beginPath(); c.arc(px, py, Math.max(1, E * 0.18), 0, Math.PI * 2); c.fill();
    }
    if (r.chassi === "dif2") {
      const [bx, by] = this.paraTela(ch.xmin + 2, 0);
      c.fillStyle = "#c9ced6"; c.beginPath(); c.arc(bx, by, E, 0, Math.PI * 2); c.fill();
    }
    // tijolo EV42
    const tw = Math.min(8, r.largura - 3.5), tx = (ch.xmin + ch.xmax) / 2 - 1;
    const [ex, ey] = this.paraTela(tx + 3.25, -tw / 2);
    c.fillStyle = "#efe9dc";
    arred(c, ex, ey, tw * E, 6.5 * E, 0.6 * E); c.fill();
    c.fillStyle = "#4fd6d0";
    const [sx, sy] = this.paraTela(tx + 2.5, -1.7);
    c.fillRect(sx, sy, 3.4 * E, 3 * E);
    c.fillStyle = "#1d1433";
    c.font = `800 ${Math.max(9, E * 0.95)}px "Baloo 2", system-ui`;
    const [lx, ly] = this.paraTela(tx - 1.8, 0);
    c.fillText("EV42", lx, ly);

    // peças
    for (const p of r.pecas) {
      const inf = INFO_PECA[p.tipo];
      const [w, h] = tamanhoNaTela(p, inf.w, inf.h);
      const [px, py] = this.paraTela(p.x, p.y);
      const sel = p.id === this.selecionada;
      c.globalAlpha = p.dir === "baixo" ? 0.85 : 1;
      c.fillStyle = inf.cor;
      arred(c, px - (w / 2) * E, py - (h / 2) * E, w * E, h * E, Math.min(w, h) * E * 0.25);
      c.fill();
      if (p.dir === "baixo") { c.strokeStyle = "rgba(0,0,0,0.45)"; c.setLineDash([3, 2]); c.lineWidth = 1.2; c.stroke(); c.setLineDash([]); }
      c.globalAlpha = 1;
      if (sel) { c.strokeStyle = "#8fd651"; c.lineWidth = 3; c.stroke(); }
      // seta de direção
      if (p.dir !== "baixo" && ehDirecional(p.tipo)) {
        const a = { frente: -Math.PI / 2, tras: Math.PI / 2, esquerda: Math.PI, direita: 0 }[p.dir];
        c.strokeStyle = "#0c1a24"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * E * 1.6, py + Math.sin(a) * E * 1.6); c.stroke();
      }
      if (p.tipo === "barra") {
        const n = p.n ?? 5, esp = n >= 8 ? 0.95 : 1.25;
        c.fillStyle = "#0c1a24";
        for (let i = 0; i < n; i++) { const [qx, qy] = this.paraTela(p.x, p.y + (i - (n - 1) / 2) * esp); c.beginPath(); c.arc(qx, qy, E * 0.25, 0, Math.PI * 2); c.fill(); }
      }
      if (p.porta) {
        const t = p.porta;
        c.font = `800 ${Math.max(10, E * 0.9)}px "Baloo 2", system-ui`;
        const tw2 = c.measureText(t).width + 6;
        const bx = px + (w / 2) * E - 2, by = py - (h / 2) * E - 8;
        c.fillStyle = ehSensor(p.tipo) ? "#4fd6d0" : "#c9b6ff";
        arred(c, bx - tw2 / 2, by - 7, tw2, 15, 7); c.fill();
        c.fillStyle = "#0c1a24"; c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(t, bx, by + 0.5);
        c.textBaseline = "alphabetic";
      }
    }
  }

  // ------------------------------------------------------------------ painel da peça
  private mostrarPropriedades() {
    const box = this.raiz.querySelector(".props") as HTMLElement;
    const p = this.robo.pecas.find((q) => q.id === this.selecionada);
    if (!p) { box.hidden = true; box.innerHTML = ""; return; }
    const inf = INFO_PECA[p.tipo];
    box.hidden = false;
    const rodas = portasRodas(this.robo);
    const usadas = new Set(this.robo.pecas.filter((q) => q !== p).map((q) => q.porta));
    const opcoes = inf.grupo === "estrutura" ? [] : (ehSensor(p.tipo) ? PORTAS_SENSOR : PORTAS_MOTOR.filter((x) => !rodas.includes(x)));
    box.innerHTML = `
      <h3><span class="peca-ico" style="--c:${inf.cor}"></span> <span class="nome"></span></h3>
      <p class="dica"></p>
      <div class="linha-campos">
        ${opcoes.length ? `<label class="campo">Porta<select data-p="porta">${opcoes.map((o) => `<option value="${o}" ${o === p.porta ? "selected" : ""}>${o}${usadas.has(o) ? " (ocupada)" : ""}</option>`).join("")}</select></label>` : ""}
        ${inf.dirs.length > 1 ? `<label class="campo">Direção<select data-p="dir">${inf.dirs.map((d) => `<option value="${d}" ${d === p.dir ? "selected" : ""}>${NOME_DIR[d]}</option>`).join("")}</select></label>` : ""}
        ${p.tipo === "barra" ? `<label class="campo">Sensores<select data-p="n">${[3, 5, 8].map((n) => `<option ${n === (p.n ?? 5) ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
      </div>
      <div class="mover">
        <button type="button" data-m="f" aria-label="Mover para a frente">▲</button>
        <button type="button" data-m="e" aria-label="Mover para a esquerda">◀</button>
        <button type="button" data-m="d" aria-label="Mover para a direita">▶</button>
        <button type="button" data-m="t" aria-label="Mover para trás">▼</button>
        <span class="pos"></span>
        <button type="button" class="perigo" data-m="x">Remover</button>
      </div>
      <p class="uso"></p>`;
    (box.querySelector(".nome") as HTMLElement).textContent = inf.nome;
    (box.querySelector(".peca-ico") as HTMLElement).textContent = inf.icone;
    (box.querySelector(".dica") as HTMLElement).textContent = inf.dica;
    (box.querySelector(".uso") as HTMLElement).textContent = inf.uso ? `No código: ${inf.uso}` : "";
    (box.querySelector(".pos") as HTMLElement).textContent = `${fmt(p.x)} cm à frente · ${fmt(Math.abs(p.y))} cm ${p.y < 0 ? "à esquerda" : p.y > 0 ? "à direita" : "no centro"}`;
    const selPorta = box.querySelector('[data-p="porta"]') as HTMLSelectElement | null;
    if (selPorta) selPorta.onchange = () => {
      // se a porta escolhida já tinha peça, as duas trocam de porta
      const outra = this.robo.pecas.find((q) => q !== p && q.porta === selPorta.value);
      if (outra) outra.porta = p.porta;
      p.porta = selPorta.value;
      this.mudou();
    };
    const selDir = box.querySelector('[data-p="dir"]') as HTMLSelectElement | null;
    if (selDir) selDir.onchange = () => { p.dir = selDir.value as DirecaoPeca; this.mudou(); };
    const selN = box.querySelector('[data-p="n"]') as HTMLSelectElement | null;
    if (selN) selN.onchange = () => { p.n = Number(selN.value); this.mudou(); };
    box.querySelectorAll<HTMLButtonElement>("[data-m]").forEach((b) => {
      b.onclick = () => {
        const m = b.dataset.m;
        if (m === "x") { this.robo.pecas = this.robo.pecas.filter((q) => q !== p); this.selecionada = null; this.mudou(); return; }
        const [nx, ny] = this.limitar(p.x + (m === "f" ? 0.5 : m === "t" ? -0.5 : 0), p.y + (m === "d" ? 0.5 : m === "e" ? -0.5 : 0));
        p.x = nx; p.y = ny;
        this.mudou();
      };
    });
  }

  private mostrarPortas() {
    const box = this.raiz.querySelector(".mapa-portas") as HTMLElement;
    const rodas = portasRodas(this.robo);
    const nomeRoda: Record<string, string> = this.robo.chassi === "omni"
      ? { A: "Roda frente-esq.", B: "Roda frente-dir.", C: "Roda trás-esq.", D: "Roda trás-dir." }
      : { A: "Roda esquerda", B: "Roda direita" };
    const cel = (porta: string) => {
      const p = this.robo.pecas.find((q) => q.porta === porta);
      const nome = p ? INFO_PECA[p.tipo].nome : rodas.includes(porta) ? nomeRoda[porta] : "";
      return `<div class="porta ${nome ? "usada" : ""}"><b>${porta}</b><span>${nome || "livre"}</span></div>`;
    };
    box.innerHTML = `<div class="portas-linha">${PORTAS_MOTOR.map(cel).join("")}</div><div class="portas-linha">${PORTAS_SENSOR.map(cel).join("")}</div>`;
  }
}

function deslizador(k: string, rotulo: string, min: number, max: number, passo: number) {
  return `<label class="campo deslizador"><span>${rotulo} <b data-v="${k}"></b></span><input type="range" data-c="${k}" min="${min}" max="${max}" step="${passo}"></label>`;
}

const snap = (v: number) => Math.round(v * 2) / 2;
const fmt = (v: number) => v.toFixed(1).replace(".", ",");

function ehDirecional(t: TipoPeca) {
  return ["ultrassom", "ir_dist", "obstaculo", "toque", "garra", "braco_garra", "cacamba", "servo"].includes(t);
}

/** Largura e altura da peça na tela (largura = lateral do robô, altura = frente/trás). */
function tamanhoNaTela(p: Peca, w: number, h: number): [number, number] {
  // w = medida na frente (x), h = medida na lateral (y)
  const giro = p.dir === "esquerda" || p.dir === "direita";
  return giro ? [w, h] : [h, w];
}

function arred(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if ((c as any).roundRect) (c as any).roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  else c.rect(x, y, w, h);
}
