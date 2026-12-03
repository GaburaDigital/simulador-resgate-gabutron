// Montagem do robô: vista de cima com grade de furos (1 cm). O aluno toca numa peça da
// paleta e depois no robô para colocar; toca numa peça colocada para ajustar ou arrastar.
// Cada roda tem o seu motor grande (roxo), ligado numa porta de A a H: toque na roda
// ou no motor para trocar a porta. Na tela a frente do robô aponta para CIMA.
// Zoom: botões + e −, roda do mouse ou pinça com dois dedos. Arraste o fundo para mover a vista.

import type { DirecaoPeca, Peca, Robo, TipoPeca } from "../tipos";
import {
  INFO_PECA, ORDEM_PECAS, NOMES_CHASSI, PORTAS_MOTOR, PORTAS_SENSOR, ehSensor, massaRobo, novaPeca,
  portasRodas, nomesRodas, posicoesRodas, retChassi,
} from "./pecas";
import { icone } from "../interface/icones";

const NOME_DIR: Record<DirecaoPeca, string> = { frente: "Frente", tras: "Trás", esquerda: "Esquerda", direita: "Direita", baixo: "Para o chão" };

export class EditorMontagem {
  private cv: HTMLCanvasElement;
  private escala = 10;
  private zoom = 1;
  private pan = { x: 0, y: 0 }; // deslocamento da vista (px)
  private centro = { x: 0, y: 0 };
  private colocando: TipoPeca | null = null;
  /** id da peça selecionada, ou "roda:N" para uma roda + motor. */
  private selecionada: string | null = null;
  private arrasto: { id: string; dx: number; dy: number; moveu: boolean } | null = null;
  private arrastoVista: { x: number; y: number; px: number; py: number } | null = null;
  private dedos = new Map<number, { x: number; y: number }>();
  private pinca: { dist: number; zoom: number } | null = null;

  constructor(private raiz: HTMLElement, private robo: Robo, private aoMudar: (r: Robo) => void) {
    raiz.innerHTML = `
      <div class="montar-vista">
        <canvas class="cv-robo" aria-label="Robô visto de cima"></canvas>
        <div class="montar-dica"></div>
        <div class="zoom-barra" role="group" aria-label="Zoom">
          <button type="button" data-z="-" aria-label="Diminuir zoom">${icone("menos")}</button>
          <span class="zoom-valor">100%</span>
          <button type="button" data-z="+" aria-label="Aumentar zoom">${icone("mais")}</button>
          <button type="button" data-z="0" aria-label="Centralizar" title="Centralizar o robô">${icone("centro")}<span>Centralizar</span></button>
        </div>
        <div class="montar-info"></div>
      </div>
      <div class="montar-lado">
        <section class="cartao props" hidden></section>
        <section class="cartao">
          <h3>Peças <small>toque numa peça e depois no robô</small></h3>
          <div class="paleta"></div>
        </section>
        <section class="cartao rodas-cartao">
          <h3>${icone("roda")} Motores e rodas</h3>
          <p class="dica">Cada roda tem o seu <b>motor grande</b> (roxo no desenho). Para andar reto, os motores giram juntos; para virar, um gira mais que o outro. Toque numa roda ou no motor no desenho para escolher a porta.</p>
          <label class="campo">Tipo de tração
            <select data-c="chassi">${Object.entries(NOMES_CHASSI).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
          </label>
          <div class="lista-rodas"></div>
          <div class="campo"><span>Tamanho da roda</span>
            <div class="presets">
              <button type="button" data-roda="4.2">Pequena</button>
              <button type="button" data-roda="5.6">Média</button>
              <button type="button" data-roda="8.2">Grande</button>
            </div>
          </div>
          ${deslizador("roda", "Diâmetro da roda", 4, 8.2, 0.2)}
          ${deslizador("largura", "Distância entre as rodas", 10, 22, 0.5)}
          ${deslizador("comprimento", "Comprimento do chassi", 12, 26, 0.5)}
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
    const z = this.zoom, p = { ...this.pan };
    this.zoom = 1; this.pan = { x: 0, y: 0 };
    this.desenhar();
    const url = this.cv.toDataURL("image/png");
    this.zoom = z; this.pan = p;
    this.desenhar();
    return url;
  }

  private mudou() {
    this.robo.rodas = portasRodas(this.robo);
    this.aoMudar(this.robo);
    this.atualizarTudo();
  }

  private atualizarTudo() {
    const q = (s: string) => this.raiz.querySelector(s) as HTMLInputElement;
    q('[data-c="chassi"]').value = this.robo.chassi;
    for (const k of ["largura", "comprimento", "roda"] as const) {
      q(`[data-c="${k}"]`).value = String(this.robo[k]);
      (this.raiz.querySelector(`[data-v="${k}"]`) as HTMLElement).textContent = `${fmt(this.robo[k])} cm`;
    }
    this.raiz.querySelectorAll<HTMLButtonElement>("[data-roda]").forEach((b) => b.classList.toggle("ativo", Math.abs(Number(b.dataset.roda) - this.robo.roda) < 0.05));
    this.mostrarRodas();
    this.mostrarPropriedades();
    this.mostrarPortas();
    this.desenhar();
    const info = this.raiz.querySelector(".montar-info") as HTMLElement;
    info.textContent = `${this.robo.pecas.length} peças · ${fmt(massaRobo(this.robo) / 1000, 2)} kg`;
    const dica = this.raiz.querySelector(".montar-dica") as HTMLElement;
    dica.textContent = this.colocando ? `Toque no robô para colocar: ${INFO_PECA[this.colocando].nome}` : "";
    dica.hidden = !this.colocando;
    this.raiz.querySelectorAll<HTMLButtonElement>(".paleta button").forEach((b) => b.classList.toggle("ativo", b.dataset.t === this.colocando));
    (this.raiz.querySelector(".zoom-valor") as HTMLElement).textContent = `${Math.round(this.zoom * 100)}%`;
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
        b.innerHTML = `<span class="peca-ico" style="--c:${i.cor}">${icone(t)}</span><span></span>`;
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
      this.robo.chassi = sel.value as Robo["chassi"];
      // omni precisa de 4 motores; os outros, de 2
      const rodas = portasRodas(this.robo);
      this.robo.rodas = rodas;
      // peças que estavam numa porta que agora é de roda vão para outra porta livre
      for (const p of this.robo.pecas) {
        if (p.porta && rodas.includes(p.porta)) {
          const usadas = new Set([...this.robo.pecas.map((x) => x.porta), ...rodas]);
          p.porta = PORTAS_MOTOR.find((x) => !usadas.has(x)) ?? "";
        }
      }
      if (this.selecionada?.startsWith("roda:")) this.selecionada = null;
      this.mudou();
    };
    for (const k of ["largura", "comprimento", "roda"] as const) {
      const inp = this.raiz.querySelector(`[data-c="${k}"]`) as HTMLInputElement;
      inp.oninput = () => { this.robo[k] = Number(inp.value); this.mudou(); };
    }
    this.raiz.querySelectorAll<HTMLButtonElement>("[data-roda]").forEach((b) => (b.onclick = () => { this.robo.roda = Number(b.dataset.roda); this.mudou(); }));
    this.raiz.querySelectorAll<HTMLButtonElement>("[data-z]").forEach((b) => (b.onclick = () => {
      const z = b.dataset.z;
      if (z === "0") { this.zoom = 1; this.pan = { x: 0, y: 0 }; }
      else this.definirZoom(this.zoom * (z === "+" ? 1.35 : 1 / 1.35));
      this.atualizarTudo();
    }));
  }

  private definirZoom(z: number, ox?: number, oy?: number) {
    const novo = Math.max(0.6, Math.min(5, z));
    // mantém parado o ponto embaixo do dedo/mouse (ou o meio da tela)
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    const cx = ox ?? W / 2, cy = oy ?? H / 2;
    const f = novo / this.zoom;
    const baseX = W / 2 + this.pan.x, baseY = H / 2 + this.pan.y;
    this.pan.x += (cx - baseX) * (1 - f);
    this.pan.y += (cy - baseY) * (1 - f);
    this.zoom = novo;
  }

  // ------------------------------------------------------------------ canvas
  private paraTela(x: number, y: number): [number, number] {
    return [this.centro.x + y * this.escala, this.centro.y - x * this.escala];
  }
  private paraRobo(px: number, py: number): [number, number] {
    return [(this.centro.y - py) / this.escala, (px - this.centro.x) / this.escala];
  }

  private ligarCanvas() {
    const local = (e: PointerEvent | WheelEvent) => {
      const r = this.cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      const p = local(e);
      this.definirZoom(this.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y);
      this.atualizarTudo();
    }, { passive: false });

    this.cv.addEventListener("pointerdown", (e) => {
      const p = local(e);
      this.dedos.set(e.pointerId, p);
      this.cv.setPointerCapture(e.pointerId);
      if (this.dedos.size === 2) {
        // começo da pinça: cancela qualquer arrasto
        const [a, b] = [...this.dedos.values()];
        this.pinca = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoom };
        this.arrasto = null; this.arrastoVista = null;
        return;
      }
      const [x, y] = this.paraRobo(p.x, p.y);
      if (this.colocando) {
        const [sx, sy] = this.limitar(snap(x), snap(y));
        const pc = novaPeca(this.robo, this.colocando, sx, sy);
        this.robo.pecas.push(pc);
        this.selecionada = pc.id;
        this.colocando = null;
        this.mudou();
        return;
      }
      const alvo = this.pecaEm(x, y);
      if (alvo) {
        this.selecionada = alvo.id;
        this.arrasto = { id: alvo.id, dx: alvo.x - x, dy: alvo.y - y, moveu: false };
      } else {
        const roda = this.rodaEm(x, y);
        this.selecionada = roda >= 0 ? `roda:${roda}` : null;
        if (roda < 0) this.arrastoVista = { x: p.x, y: p.y, px: this.pan.x, py: this.pan.y };
      }
      this.atualizarTudo();
    });
    this.cv.addEventListener("pointermove", (e) => {
      if (!this.dedos.has(e.pointerId)) return;
      const p = local(e);
      this.dedos.set(e.pointerId, p);
      if (this.pinca && this.dedos.size === 2) {
        const [a, b] = [...this.dedos.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.definirZoom(this.pinca.zoom * (d / Math.max(1, this.pinca.dist)), (a.x + b.x) / 2, (a.y + b.y) / 2);
        this.desenhar();
        (this.raiz.querySelector(".zoom-valor") as HTMLElement).textContent = `${Math.round(this.zoom * 100)}%`;
        return;
      }
      if (this.arrastoVista) {
        this.pan.x = this.arrastoVista.px + p.x - this.arrastoVista.x;
        this.pan.y = this.arrastoVista.py + p.y - this.arrastoVista.y;
        this.desenhar();
        return;
      }
      if (!this.arrasto) return;
      const [x, y] = this.paraRobo(p.x, p.y);
      const pc = this.robo.pecas.find((q) => q.id === this.arrasto!.id);
      if (!pc) return;
      const [nx, ny] = this.limitar(snap(x + this.arrasto.dx), snap(y + this.arrasto.dy));
      if (nx !== pc.x || ny !== pc.y) { pc.x = nx; pc.y = ny; this.arrasto.moveu = true; this.desenhar(); this.mostrarPosicao(pc); }
    });
    const soltar = (e: PointerEvent) => {
      this.dedos.delete(e.pointerId);
      if (this.dedos.size < 2) this.pinca = null;
      if (this.arrasto?.moveu) this.mudou();
      this.arrasto = null;
      this.arrastoVista = null;
    };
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
      if (Math.abs(x - p.x) <= Math.max(1.2, h / 2) + 0.3 && Math.abs(y - p.y) <= Math.max(1.2, w / 2) + 0.3) return p;
    }
    return undefined;
  }

  /** Índice da roda (ou do motor dela) embaixo do ponto, ou -1. */
  private rodaEm(x: number, y: number): number {
    const pos = posicoesRodas(this.robo);
    const r = this.robo.roda / 2;
    for (let i = 0; i < pos.length; i++) {
      const [rx, ry] = pos[i];
      const motorY = ry - Math.sign(ry) * 2.6;
      if (Math.abs(x - rx) <= Math.max(r, 2.4) + 0.5 && (Math.abs(y - ry) <= 1.6 || Math.abs(y - motorY) <= 1.6)) return i;
    }
    return -1;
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
    this.escala = Math.min(W / (r.largura + 14), H / (r.comprimento + 18)) * this.zoom;
    this.centro = { x: W / 2 + this.pan.x, y: H / 2 + this.pan.y + ((ch.xmax + ch.xmin) / 2) * this.escala };
    const E = this.escala;
    c.clearRect(0, 0, W, H);

    // grade de furos (1 cm); com zoom grande mostra a régua de 5 em 5 cm
    for (let gx = -30; gx <= 30; gx++) for (let gy = -30; gy <= 30; gy++) {
      const [px, py] = this.paraTela(gx, gy);
      if (px < -2 || py < -2 || px > W + 2 || py > H + 2) continue;
      const forte = gx % 5 === 0 && gy % 5 === 0;
      c.fillStyle = forte ? "rgba(201,182,255,0.32)" : "rgba(201,182,255,0.12)";
      const t = forte ? 2.4 : 1.5;
      c.fillRect(px - t / 2, py - t / 2, t, t);
    }
    // eixo das rodas (referência x = 0)
    const [ax0, ay0] = this.paraTela(0, -r.largura / 2 - 4), [ax1] = this.paraTela(0, r.largura / 2 + 4);
    c.strokeStyle = "rgba(79,214,208,0.25)"; c.setLineDash([4, 4]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(ax0, ay0); c.lineTo(ax1, ay0); c.stroke(); c.setLineDash([]);

    // seta da frente (desenhada, sem símbolo de texto)
    const [fx, fy] = this.paraTela(ch.xmax + 6.5, 0);
    c.fillStyle = "rgba(143,214,81,0.9)";
    c.beginPath(); c.moveTo(fx, fy - 12); c.lineTo(fx - 8, fy); c.lineTo(fx + 8, fy); c.closePath(); c.fill();
    c.font = `700 ${Math.max(11, Math.min(16, E * 1.1))}px "Baloo 2", system-ui`;
    c.textAlign = "center";
    c.fillText("FRENTE", fx, fy + 16);

    // rodas e motores
    const raio = r.roda / 2;
    const pr = portasRodas(r);
    const pos = posicoesRodas(r);
    const selRoda = this.selecionada?.startsWith("roda:") ? Number(this.selecionada.slice(5)) : -1;
    const roda = (x: number, y: number, comp: number, sel: boolean) => {
      const [px, py] = this.paraTela(x, y);
      c.fillStyle = "#2a2d33";
      arred(c, px - 1.1 * E, py - (comp / 2) * E, 2.2 * E, comp * E, 0.5 * E);
      c.fill();
      if (sel) { c.strokeStyle = "#8fd651"; c.lineWidth = 3; c.stroke(); }
      c.fillStyle = "#8fd651";
      c.fillRect(px - 1.15 * E, py - 0.3 * E, 2.3 * E, 0.6 * E);
    };
    const motor = (x: number, y: number, porta: string, sel: boolean) => {
      const my = y - Math.sign(y) * 2.6;
      const [px, py] = this.paraTela(x, my);
      c.fillStyle = "#7b4fd6";
      arred(c, px - 1.3 * E, py - 2.1 * E, 2.6 * E, 4.2 * E, 0.5 * E);
      c.fill();
      if (sel) { c.strokeStyle = "#8fd651"; c.lineWidth = 3; c.stroke(); }
      etiqueta(c, porta, px, py, "#c9b6ff", E);
    };
    if (r.chassi === "dif2") {
      roda(0, -r.largura / 2, r.roda, selRoda === 0); roda(0, r.largura / 2, r.roda, selRoda === 1);
    } else if (r.chassi === "esteira") {
      roda((ch.xmin + ch.xmax) / 2, -r.largura / 2, ch.xmax - ch.xmin, selRoda === 0);
      roda((ch.xmin + ch.xmax) / 2, r.largura / 2, ch.xmax - ch.xmin, selRoda === 1);
    } else if (r.chassi === "dif4") {
      const xf = ch.xmax - raio - 0.5, xt = ch.xmin + raio + 0.5;
      for (const [i, y] of [[0, -r.largura / 2], [1, r.largura / 2]] as [number, number][]) {
        roda(xf, y, r.roda, selRoda === i); roda(xt, y, r.roda, selRoda === i);
        // corrente ligando as duas rodas do mesmo lado
        const [p1x, p1y] = this.paraTela(xf, y), [, p2y] = this.paraTela(xt, y);
        c.strokeStyle = "rgba(201,182,255,0.6)"; c.lineWidth = 2; c.setLineDash([3, 3]);
        c.beginPath(); c.moveTo(p1x, p1y); c.lineTo(p1x, p2y); c.stroke(); c.setLineDash([]);
      }
    } else {
      pos.forEach(([x, y], i) => roda(x, y, r.roda, selRoda === i));
    }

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
    // motores das rodas (por cima do chassi, para o aluno ver e tocar)
    if (r.chassi === "dif2" || r.chassi === "omni") pos.forEach(([x, y], i) => motor(x, y, pr[i], selRoda === i));
    else {
      const xm = r.chassi === "dif4" ? (ch.xmax + ch.xmin) / 2 : 0;
      motor(xm, -r.largura / 2, pr[0], selRoda === 0); motor(xm, r.largura / 2, pr[1], selRoda === 1);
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
    c.textAlign = "center";
    const [lx, ly] = this.paraTela(tx - 1.8, 0);
    c.fillText("EV42", lx, ly);

    // peças
    for (const p of r.pecas) {
      const inf = INFO_PECA[p.tipo];
      const [w, h] = tamanhoNaTela(p, inf.w, inf.h);
      const [px, py] = this.paraTela(p.x, p.y);
      const sel = p.id === this.selecionada;
      c.globalAlpha = p.dir === "baixo" ? 0.88 : 1;
      c.fillStyle = inf.cor;
      arred(c, px - (w / 2) * E, py - (h / 2) * E, w * E, h * E, Math.min(w, h) * E * 0.25);
      c.fill();
      if (p.dir === "baixo") { c.strokeStyle = "rgba(0,0,0,0.45)"; c.setLineDash([3, 2]); c.lineWidth = 1.2; c.stroke(); c.setLineDash([]); }
      c.globalAlpha = 1;
      if (sel) { c.strokeStyle = "#8fd651"; c.lineWidth = 3; c.stroke(); }
      if (p.dir !== "baixo" && ehDirecional(p.tipo)) {
        const a = { frente: -Math.PI / 2, tras: Math.PI / 2, esquerda: Math.PI, direita: 0 }[p.dir];
        c.strokeStyle = "#0c1a24"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * E * 1.6, py + Math.sin(a) * E * 1.6); c.stroke();
      }
      // pontos de leitura dos sensores de chão (onde o sensor "olha")
      c.fillStyle = "#0c1a24";
      if (p.tipo === "barra") {
        const n = p.n ?? 5, esp = n >= 8 ? 0.95 : 1.25;
        for (let i = 0; i < n; i++) { const [qx, qy] = this.paraTela(p.x, p.y + (i - (n - 1) / 2) * esp); c.beginPath(); c.arc(qx, qy, E * 0.25, 0, Math.PI * 2); c.fill(); }
      } else if (p.dir === "baixo") {
        c.beginPath(); c.arc(px, py, Math.max(1.5, E * 0.25), 0, Math.PI * 2); c.fill();
      }
      if (p.porta) etiqueta(c, p.porta, px + (w / 2) * E - 2, py - (h / 2) * E - 8, ehSensor(p.tipo) ? "#4fd6d0" : "#c9b6ff", E);
    }
  }

  // ------------------------------------------------------------------ painel da peça / roda
  private mostrarPosicao(p: Peca) {
    const el = this.raiz.querySelector(".props .pos");
    if (el) el.textContent = textoPosicao(p);
  }

  private mostrarPropriedades() {
    const box = this.raiz.querySelector(".props") as HTMLElement;
    if (this.selecionada?.startsWith("roda:")) return this.mostrarRoda(box, Number(this.selecionada.slice(5)));
    const p = this.robo.pecas.find((q) => q.id === this.selecionada);
    if (!p) { box.hidden = true; box.innerHTML = ""; return; }
    const inf = INFO_PECA[p.tipo];
    box.hidden = false;
    const rodas = portasRodas(this.robo);
    const usadas = new Set(this.robo.pecas.filter((q) => q !== p).map((q) => q.porta));
    const opcoes = inf.grupo === "estrutura" ? [] : (ehSensor(p.tipo) ? PORTAS_SENSOR : PORTAS_MOTOR.filter((x) => !rodas.includes(x)));
    box.innerHTML = `
      <h3><span class="peca-ico" style="--c:${inf.cor}">${icone(p.tipo)}</span> <span class="nome"></span></h3>
      <p class="dica"></p>
      <div class="linha-campos">
        ${opcoes.length ? `<label class="campo">Porta<select data-p="porta">${opcoes.map((o) => `<option value="${o}" ${o === p.porta ? "selected" : ""}>${o}${usadas.has(o) ? " (ocupada)" : ""}</option>`).join("")}</select></label>` : ""}
        ${inf.dirs.length > 1 ? `<label class="campo">Direção<select data-p="dir">${inf.dirs.map((d) => `<option value="${d}" ${d === p.dir ? "selected" : ""}>${NOME_DIR[d]}</option>`).join("")}</select></label>` : ""}
        ${p.tipo === "barra" ? `<label class="campo">Sensores<select data-p="n">${[3, 5, 8].map((n) => `<option ${n === (p.n ?? 5) ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
      </div>
      <div class="mover">
        <button type="button" data-m="f" aria-label="Mover para a frente">${icone("seta_cima")}</button>
        <button type="button" data-m="e" aria-label="Mover para a esquerda">${icone("seta_esq")}</button>
        <button type="button" data-m="d" aria-label="Mover para a direita">${icone("seta_dir")}</button>
        <button type="button" data-m="t" aria-label="Mover para trás">${icone("seta_baixo")}</button>
        <select data-p="passo" aria-label="Tamanho do passo"><option value="0.5">0,5 cm</option><option value="1">1 cm</option><option value="2">2 cm</option></select>
        <button type="button" class="perigo" data-m="x">${icone("lixeira")}Remover</button>
      </div>
      <p class="pos"></p>
      <p class="uso"></p>`;
    (box.querySelector(".nome") as HTMLElement).textContent = inf.nome;
    (box.querySelector(".dica") as HTMLElement).textContent = inf.dica;
    (box.querySelector(".uso") as HTMLElement).textContent = inf.uso ? `No código: ${inf.uso}` : "";
    this.mostrarPosicao(p);
    const selPasso = box.querySelector('[data-p="passo"]') as HTMLSelectElement;
    selPasso.value = String(this.passo);
    selPasso.onchange = () => { this.passo = Number(selPasso.value); };
    const selPorta = box.querySelector('[data-p="porta"]') as HTMLSelectElement | null;
    if (selPorta) selPorta.onchange = () => {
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
        const m = b.dataset.m, d = this.passo;
        if (m === "x") { this.robo.pecas = this.robo.pecas.filter((q) => q !== p); this.selecionada = null; this.mudou(); return; }
        const [nx, ny] = this.limitar(p.x + (m === "f" ? d : m === "t" ? -d : 0), p.y + (m === "d" ? d : m === "e" ? -d : 0));
        p.x = nx; p.y = ny;
        this.mudou();
      };
    });
  }
  private passo = 0.5;

  private mostrarRoda(box: HTMLElement, i: number) {
    const r = this.robo;
    const pr = portasRodas(r);
    if (i >= pr.length) { box.hidden = true; return; }
    box.hidden = false;
    const nome = nomesRodas(r)[i];
    const dono = (porta: string) => {
      const pc = r.pecas.find((q) => q.porta === porta);
      if (pc) return ` (${INFO_PECA[pc.tipo].nome})`;
      const j = pr.indexOf(porta);
      return j >= 0 && j !== i ? ` (${nomesRodas(r)[j].toLowerCase()})` : "";
    };
    box.innerHTML = `
      <h3><span class="peca-ico" style="--c:#7b4fd6">${icone("motor")}</span> ${nome} + motor grande</h3>
      <p class="dica">Este motor grande gira a ${nome.toLowerCase()}. No programa, os blocos do robô (andar, rodas, girar) já usam as portas das rodas sozinhos. Para mexer só nesta roda: <code>motor.ligar("${pr[i]}", 50)</code>.</p>
      <label class="campo">Porta do motor<select data-p="porta-roda">${PORTAS_MOTOR.map((o) => `<option value="${o}" ${o === pr[i] ? "selected" : ""}>${o}${dono(o)}</option>`).join("")}</select></label>
      <p class="dica">Se escolher uma porta que já tem outra coisa ligada, as duas trocam de lugar.</p>`;
    const sel = box.querySelector('[data-p="porta-roda"]') as HTMLSelectElement;
    sel.onchange = () => {
      const nova = sel.value, velha = pr[i];
      const j = pr.indexOf(nova);
      if (j >= 0) pr[j] = velha; // troca com a outra roda
      const pc = r.pecas.find((q) => q.porta === nova);
      if (pc) pc.porta = velha; // troca com a peça
      pr[i] = nova;
      r.rodas = pr;
      this.mudou();
    };
  }

  private mostrarRodas() {
    const box = this.raiz.querySelector(".lista-rodas") as HTMLElement;
    const pr = portasRodas(this.robo);
    box.innerHTML = nomesRodas(this.robo).map((n, i) => `<button type="button" class="roda-linha" data-sel-roda="${i}"><span class="peca-ico" style="--c:#7b4fd6">${icone("motor")}</span><span>${n}</span><b>porta ${pr[i]}</b></button>`).join("");
    box.querySelectorAll<HTMLButtonElement>("[data-sel-roda]").forEach((b) => (b.onclick = () => {
      this.selecionada = `roda:${b.dataset.selRoda}`;
      this.atualizarTudo();
      this.raiz.querySelector(".props")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }));
  }

  private mostrarPortas() {
    const box = this.raiz.querySelector(".mapa-portas") as HTMLElement;
    const pr = portasRodas(this.robo);
    const nomes = nomesRodas(this.robo);
    const cel = (porta: string) => {
      const p = this.robo.pecas.find((q) => q.porta === porta);
      const j = pr.indexOf(porta);
      const nome = p ? INFO_PECA[p.tipo].nome : j >= 0 ? `Motor: ${nomes[j].toLowerCase()}` : "";
      return `<div class="porta ${nome ? "usada" : ""} ${j >= 0 ? "roda" : ""}"><b>${porta}</b><span>${nome || "livre"}</span></div>`;
    };
    box.innerHTML = `<div class="portas-titulo">Motores</div><div class="portas-linha">${PORTAS_MOTOR.map(cel).join("")}</div><div class="portas-titulo">Sensores</div><div class="portas-linha">${PORTAS_SENSOR.map(cel).join("")}</div>`;
  }
}

function deslizador(k: string, rotulo: string, min: number, max: number, passo: number) {
  return `<label class="campo deslizador"><span>${rotulo} <b data-v="${k}"></b></span><input type="range" data-c="${k}" min="${min}" max="${max}" step="${passo}"></label>`;
}

function etiqueta(c: CanvasRenderingContext2D, t: string, x: number, y: number, cor: string, E: number) {
  c.font = `800 ${Math.max(10, Math.min(15, E * 0.9))}px "Baloo 2", system-ui`;
  const w = c.measureText(t).width + 8;
  c.fillStyle = cor;
  arred(c, x - w / 2, y - 8, w, 16, 8); c.fill();
  c.fillStyle = "#0c1a24"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(t, x, y + 0.5);
  c.textBaseline = "alphabetic";
}

const snap = (v: number) => Math.round(v * 2) / 2;
const fmt = (v: number, casas = 1) => v.toFixed(casas).replace(".", ",");

function textoPosicao(p: Peca) {
  return `${fmt(p.x)} cm ${p.x >= 0 ? "à frente" : "atrás"} do eixo das rodas · ${fmt(Math.abs(p.y))} cm ${p.y < 0 ? "à esquerda" : p.y > 0 ? "à direita" : "(no centro)"}`;
}

function ehDirecional(t: TipoPeca) {
  return ["ultrassom", "ir_dist", "obstaculo", "toque", "garra", "braco_garra", "cacamba", "servo"].includes(t);
}

/** Largura e altura da peça na tela (largura = lateral do robô, altura = frente/trás). */
function tamanhoNaTela(p: Peca, w: number, h: number): [number, number] {
  const giro = p.dir === "esquerda" || p.dir === "direita";
  return giro ? [w, h] : [h, w];
}

function arred(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if ((c as any).roundRect) (c as any).roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  else c.rect(x, y, w, h);
}
