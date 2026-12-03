// Editor de pistas: grade de ladrilhos de 30 cm vista de cima. O aluno escolhe uma
// ferramenta (ladrilho, desenho, objetos, apagar, robô) e toca na arena.

import { TAM, type Arena, type CorChao, type ObjetoArena } from "../tipos";
import { LADRILHOS, DEF } from "./ladrilhos";
import { Piso, CORES_CHAO, ESC } from "./piso";
import { PISTAS } from "./pistas_prontas";
import { icone } from "../interface/icones";

type Ferramenta = "ladrilho" | "girar" | "subir" | "descer" | "desenhar" | "objeto" | "apagar" | "robo" | "buraco";

const OBJETOS: { id: string; nome: string; criar(x: number, y: number): ObjetoArena }[] = [
  { id: "caixa", nome: "Obstáculo (tijolo)", criar: (x, y) => ({ tipo: "caixa", x, y, w: 9, h: 9, ang: 0, altura: 15, cor: "#c2553f" }) },
  { id: "pilar", nome: "Pilar (garrafa)", criar: (x, y) => ({ tipo: "cilindro", x, y, r: 4.5, altura: 18, cor: "#4f7fd6" }) },
  { id: "parede", nome: "Parede (30 cm)", criar: (x, y) => ({ tipo: "caixa", x, y, w: 30, h: 2, ang: 0, altura: 12, cor: "#e9e6df" }) },
  { id: "prata", nome: "Vítima viva (prata)", criar: (x, y) => ({ tipo: "bola", x, y, r: 2.25, cor: "prata" }) },
  { id: "preta", nome: "Vítima morta (preta)", criar: (x, y) => ({ tipo: "bola", x, y, r: 2.25, cor: "preta" }) },
  { id: "azul", nome: "Bola azul", criar: (x, y) => ({ tipo: "bola", x, y, r: 2.5, cor: "azul" }) },
  { id: "lombada", nome: "Lombada", criar: (x, y) => ({ tipo: "lombada", x, y, w: 26, h: 3, ang: 0 }) },
  { id: "sala33", nome: "Sala de resgate 3×3", criar: (x, y) => sala(x, y, 90, 90) },
  { id: "sala43", nome: "Sala de resgate 4×3", criar: (x, y) => sala(x, y, 120, 90) },
];

function sala(x: number, y: number, w: number, h: number): ObjetoArena {
  const sx = Math.round(x / TAM - w / TAM / 2) * TAM, sy = Math.round(y / TAM - h / TAM / 2) * TAM;
  return {
    tipo: "sala", x: Math.max(0, sx), y: Math.max(0, sy), w, h,
    entrada: { lado: "baixo", pos: 15 }, saida: { lado: "cima", pos: w - 15 },
    areas: [{ canto: "ce", cor: "verde" }, { canto: "bd", cor: "vermelha" }],
  };
}

export class EditorPista {
  private cv: HTMLCanvasElement;
  private piso = new Piso();
  private ferramenta: Ferramenta = "ladrilho";
  private tipo = "R";
  private corTraco: CorChao = "preto";
  private larguraTraco = 1.9;
  private objeto = "caixa";
  private escala = 2;
  private desloc = { x: 0, y: 0 };
  private tracoAtual: { cor: CorChao; largura: number; pontos: [number, number][] } | null = null;

  constructor(private raiz: HTMLElement, private arena: Arena, private aoMudar: (a: Arena) => void) {
    raiz.innerHTML = `
      <div class="pista-barra">
        <select class="pista-pronta" aria-label="Pistas prontas">
          <option value="">Carregar pista pronta…</option>
          ${PISTAS.map((p) => `<option value="${p.id}">${p.nome}</option>`).join("")}
          <option value="__vazia">Arena vazia (6 × 4)</option>
        </select>
        <div class="tamanho">
          <span>Colunas</span><button type="button" data-t="c-">−</button><b data-v="c"></b><button type="button" data-t="c+">+</button>
          <span>Linhas</span><button type="button" data-t="l-">−</button><b data-v="l"></b><button type="button" data-t="l+">+</button>
        </div>
      </div>
      <div class="ferramentas" role="toolbar">
        ${[["ladrilho", "Ladrilho"], ["girar", "Girar"], ["subir", "Subir nível"], ["descer", "Descer nível"], ["desenhar", "Desenhar"], ["objeto", "Objetos"], ["apagar", "Apagar"], ["robo", "Robô"], ["buraco", "Buraco"]]
          .map(([id, n]) => `<button type="button" data-f="${id}">${n}</button>`).join("")}
      </div>
      <div class="opcoes-ferramenta"></div>
      <div class="pista-vista"><canvas class="cv-pista" aria-label="Arena vista de cima"></canvas></div>`;
    this.cv = raiz.querySelector(".cv-pista")!;
    raiz.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) => (b.onclick = () => { this.ferramenta = b.dataset.f as Ferramenta; this.opcoes(); }));
    raiz.querySelectorAll<HTMLButtonElement>("[data-t]").forEach((b) => (b.onclick = () => this.redimensionar(b.dataset.t!)));
    const sel = raiz.querySelector(".pista-pronta") as HTMLSelectElement;
    sel.onchange = () => {
      if (!sel.value) return;
      if (sel.value === "__vazia") this.arena = vazia(6, 4);
      else this.arena = PISTAS.find((p) => p.id === sel.value)!.criar();
      sel.value = "";
      this.mudou();
    };
    this.ligarCanvas();
    new ResizeObserver(() => this.desenhar()).observe(this.cv.parentElement!);
    this.opcoes();
    this.piso.desenhar(this.arena);
    this.atualizarTamanho();
  }

  definirArena(a: Arena) {
    this.arena = a;
    this.piso.desenhar(a);
    this.atualizarTamanho();
    this.desenhar();
  }

  private mudou() {
    this.piso.desenhar(this.arena);
    this.atualizarTamanho();
    this.desenhar();
    this.aoMudar(this.arena);
  }

  private atualizarTamanho() {
    (this.raiz.querySelector('[data-v="c"]') as HTMLElement).textContent = String(this.arena.colunas);
    (this.raiz.querySelector('[data-v="l"]') as HTMLElement).textContent = String(this.arena.linhas);
  }

  private redimensionar(t: string) {
    const a = this.arena;
    let C = a.colunas, L = a.linhas;
    if (t === "c+") C = Math.min(10, C + 1); if (t === "c-") C = Math.max(1, C - 1);
    if (t === "l+") L = Math.min(8, L + 1); if (t === "l-") L = Math.max(1, L - 1);
    if (C === a.colunas && L === a.linhas) return;
    const nova: Arena["ladrilhos"] = [];
    for (let r = 0; r < L; r++) for (let c = 0; c < C; c++) nova.push(r < a.linhas && c < a.colunas ? a.ladrilhos[r * a.colunas + c] : { t: ".", r: 0, n: 0 });
    a.ladrilhos = nova; a.colunas = C; a.linhas = L;
    a.inicio.x = Math.min(a.inicio.x, C * TAM - 10); a.inicio.y = Math.min(a.inicio.y, L * TAM - 10);
    this.mudou();
  }

  private opcoes() {
    this.raiz.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) => b.classList.toggle("ativo", b.dataset.f === this.ferramenta));
    const box = this.raiz.querySelector(".opcoes-ferramenta") as HTMLElement;
    box.innerHTML = "";
    const dica = (t: string) => { const p = document.createElement("p"); p.className = "dica"; p.textContent = t; box.appendChild(p); };
    if (this.ferramenta === "ladrilho") {
      const grade = document.createElement("div");
      grade.className = "grade-ladrilhos";
      for (const d of LADRILHOS) {
        const b = document.createElement("button");
        b.type = "button"; b.title = d.nome; b.className = "lad-btn" + (d.letra === this.tipo ? " ativo" : "");
        const mini = document.createElement("canvas");
        mini.width = mini.height = 48;
        const c = mini.getContext("2d")!;
        c.fillStyle = CORES_CHAO.branco; c.fillRect(0, 0, 48, 48);
        c.scale(48 / TAM, 48 / TAM);
        d.desenhar(c);
        if (d.relevo) {
          // marca desenhada: rampa = triângulo; gangorra = triângulo com tábua
          c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#7b4fd6";
          c.beginPath(); c.moveTo(3, 15); c.lineTo(13, 15); c.lineTo(13, 6); c.closePath(); c.fill();
          if (d.relevo === "gangorra") { c.fillRect(2, 4, 14, 2); }
        }
        if (d.objetos) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = d.letra === "O" ? "#c2553f" : "rgba(0,0,0,0.25)"; if (d.letra === "O") c.fillRect(19, 19, 10, 10); else { c.fillRect(4, 13, 40, 3); c.fillRect(4, 33, 40, 3); } }
        const s = document.createElement("span"); s.textContent = d.nome;
        b.append(mini, s);
        b.onclick = () => { this.tipo = d.letra; this.opcoes(); };
        grade.appendChild(b);
      }
      box.appendChild(grade);
      dica("Toque num quadrado da arena para colocar. Toque de novo para girar.");
    } else if (this.ferramenta === "desenhar") {
      const cores = document.createElement("div"); cores.className = "cores";
      for (const cor of Object.keys(CORES_CHAO) as CorChao[]) {
        const b = document.createElement("button"); b.type = "button"; b.className = "cor-btn" + (cor === this.corTraco ? " ativo" : "");
        b.style.setProperty("--c", CORES_CHAO[cor]); b.title = cor; b.setAttribute("aria-label", cor);
        b.onclick = () => { this.corTraco = cor; this.opcoes(); };
        cores.appendChild(b);
      }
      const larg = document.createElement("div"); larg.className = "larguras";
      for (const [v, n] of [[1.9, "Linha (1,9 cm)"], [2.5, "Fita (2,5 cm)"], [6, "Faixa (6 cm)"], [14, "Bloco (14 cm)"]] as [number, string][]) {
        const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.className = v === this.larguraTraco ? "ativo" : "";
        b.onclick = () => { this.larguraTraco = v; this.opcoes(); };
        larg.appendChild(b);
      }
      box.append(cores, larg);
      dica("Arraste o dedo na arena para desenhar no chão.");
    } else if (this.ferramenta === "objeto") {
      const lista = document.createElement("div"); lista.className = "larguras";
      for (const o of OBJETOS) {
        const b = document.createElement("button"); b.type = "button"; b.textContent = o.nome; b.className = o.id === this.objeto ? "ativo" : "";
        b.onclick = () => { this.objeto = o.id; this.opcoes(); };
        lista.appendChild(b);
      }
      box.appendChild(lista);
      dica("Toque na arena para colocar. Obstáculos e paredes: toque de novo em cima para girar 45°.");
    } else if (this.ferramenta === "robo") {
      const giro = document.createElement("div"); giro.className = "larguras";
      for (const [d, n] of [[-90, "90°"], [-15, "15°"], [15, "15°"], [90, "90°"]] as [number, string][]) {
        const b = document.createElement("button"); b.type = "button";
        b.innerHTML = icone(d < 0 ? "girar_esq" : "girar_dir");
        b.append(n);
        b.setAttribute("aria-label", `Girar ${n} para ${d < 0 ? "a esquerda" : "a direita"}`);
        b.onclick = () => { this.arena.inicio.ang = (this.arena.inicio.ang + d) % 360; this.mudou(); };
        giro.appendChild(b);
      }
      box.appendChild(giro);
      dica("Toque na arena para escolher onde o robô começa. Use os botões para girar.");
    } else {
      dica({
        girar: "Toque num ladrilho para girar 90°. Numa sala de resgate, troca de lugar a entrada e a saída.",
        subir: "Toque num ladrilho para subir um nível (use uma rampa para chegar lá).",
        descer: "Toque num ladrilho para descer um nível.",
        apagar: "Toque num objeto ou desenho para apagar. Num ladrilho sem nada, ele volta a ser liso.",
        buraco: "Toque num ladrilho para tirar o piso (vira buraco) ou colocar de volta.",
      }[this.ferramenta as string] ?? "");
    }
  }

  // ------------------------------------------------------------------ toque na arena
  private ligarCanvas() {
    const pos = (e: PointerEvent): [number, number] => {
      const r = this.cv.getBoundingClientRect();
      return [(e.clientX - r.left - this.desloc.x) / this.escala, (e.clientY - r.top - this.desloc.y) / this.escala];
    };
    this.cv.addEventListener("pointerdown", (e) => {
      const [x, y] = pos(e);
      const a = this.arena;
      if (this.ferramenta === "desenhar") {
        this.tracoAtual = { cor: this.corTraco, largura: this.larguraTraco, pontos: [[arr(x), arr(y)]] };
        a.tracos.push(this.tracoAtual);
        this.cv.setPointerCapture(e.pointerId);
        this.redesenharChao();
        return;
      }
      if (x < 0 || y < 0 || x >= a.colunas * TAM || y >= a.linhas * TAM) return;
      const c = Math.floor(x / TAM), r = Math.floor(y / TAM), i = r * a.colunas + c;
      const l = a.ladrilhos[i];
      switch (this.ferramenta) {
        case "ladrilho":
          if (l && l.t === this.tipo) l.r = (l.r + 1) % 4;
          else a.ladrilhos[i] = { t: this.tipo, r: 0, n: l?.n ?? 0 };
          break;
        case "girar": {
          const s = a.objetos.find((o) => o.tipo === "sala" && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) as Extract<ObjetoArena, { tipo: "sala" }> | undefined;
          if (s) { girarSala(s); break; }
          if (l) l.r = (l.r + 1) % 4;
          break;
        }
        case "subir": if (l) l.n = Math.min(3, l.n + 1); break;
        case "descer": if (l) l.n = Math.max(0, l.n - 1); break;
        case "buraco": a.ladrilhos[i] = l ? null : { t: ".", r: 0, n: 0 }; break;
        case "robo": a.inicio.x = Math.round(x); a.inicio.y = Math.round(y); break;
        case "objeto": {
          const perto = a.objetos.find((o) => (o.tipo === "caixa" || o.tipo === "lombada") && Math.hypot(o.x - x, o.y - y) < 5);
          if (perto && (perto.tipo === "caixa" || perto.tipo === "lombada")) { perto.ang = (perto.ang + 45) % 180; break; }
          a.objetos.push(OBJETOS.find((o) => o.id === this.objeto)!.criar(arr(x), arr(y)));
          break;
        }
        case "apagar": {
          const ib = a.objetos.findIndex((o) => o.tipo !== "sala" && Math.hypot((o as any).x - x, (o as any).y - y) < ((o as any).w ?? (o as any).r * 2) / 2 + 3);
          if (ib >= 0) { a.objetos.splice(ib, 1); break; }
          const it = a.tracos.findIndex((t) => t.pontos.some((p) => Math.hypot(p[0] - x, p[1] - y) < t.largura / 2 + 2));
          if (it >= 0) { a.tracos.splice(it, 1); break; }
          const is = a.objetos.findIndex((o) => o.tipo === "sala" && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
          if (is >= 0) { a.objetos.splice(is, 1); break; }
          if (l) a.ladrilhos[i] = { t: ".", r: 0, n: l.n };
          break;
        }
      }
      this.mudou();
    });
    this.cv.addEventListener("pointermove", (e) => {
      if (!this.tracoAtual) return;
      const [x, y] = pos(e);
      const ult = this.tracoAtual.pontos[this.tracoAtual.pontos.length - 1];
      if (Math.hypot(ult[0] - x, ult[1] - y) < 1) return;
      this.tracoAtual.pontos.push([arr(x), arr(y)]);
      this.redesenharChao();
    });
    const fim = () => { if (this.tracoAtual) { this.tracoAtual = null; this.mudou(); } };
    this.cv.addEventListener("pointerup", fim);
    this.cv.addEventListener("pointercancel", fim);
  }

  private redesenharChao() {
    this.piso.desenhar(this.arena);
    this.desenhar();
  }

  desenhar() {
    const cv = this.cv, pai = cv.parentElement!;
    const W = pai.clientWidth, H = pai.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const c = cv.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    const a = this.arena;
    const AW = a.colunas * TAM, AH = a.linhas * TAM;
    this.escala = Math.min((W - 16) / AW, (H - 16) / AH);
    this.desloc = { x: (W - AW * this.escala) / 2, y: (H - AH * this.escala) / 2 };
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.translate(this.desloc.x, this.desloc.y);
    // buracos: xadrez escuro
    c.fillStyle = "#081219";
    c.fillRect(0, 0, AW * this.escala, AH * this.escala);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.piso.canvas, 0, 0, AW * this.escala, AH * this.escala);
    c.scale(this.escala, this.escala);
    // níveis e relevo
    a.ladrilhos.forEach((l, i) => {
      const x = (i % a.colunas) * TAM, y = Math.floor(i / a.colunas) * TAM;
      if (!l) { c.strokeStyle = "rgba(255,122,107,0.5)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + 26, y + 26); c.moveTo(x + 26, y + 4); c.lineTo(x + 4, y + 26); c.stroke(); return; }
      const rel = DEF.get(l.t)?.relevo;
      if (l.n > 0 || rel) {
        c.fillStyle = "rgba(123,79,214,0.85)";
        c.font = "700 5px system-ui";
        c.fillText(`${rel === "rampa" ? "rampa " : rel === "gangorra" ? "gangorra " : ""}${l.n > 0 ? "nível " + l.n : ""}`, x + 1.5, y + 6);
        if (l.n > 0) { c.strokeStyle = "rgba(123,79,214,0.8)"; c.lineWidth = 0.8; c.strokeRect(x + 0.6, y + 0.6, TAM - 1.2, TAM - 1.2); }
      }
    });
    // objetos
    for (const o of [...a.objetos, ...objetosLadrilho(a)]) {
      if (o.tipo === "caixa" || o.tipo === "lombada") {
        c.save(); c.translate(o.x, o.y); c.rotate((o.ang * Math.PI) / 180);
        c.fillStyle = o.tipo === "caixa" ? o.cor : "rgba(255,255,255,0.9)";
        c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 0.4;
        c.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); c.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h);
        c.restore();
      } else if (o.tipo === "cilindro" || o.tipo === "bola") {
        c.fillStyle = o.tipo === "cilindro" ? o.cor : o.cor === "prata" ? "#dfe5ec" : o.cor === "preta" ? "#1d1d22" : "#3a6fe0";
        c.strokeStyle = "rgba(0,0,0,0.6)"; c.lineWidth = 0.4;
        c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2); c.fill(); c.stroke();
      } else if (o.tipo === "sala") {
        c.strokeStyle = "#bfb8a8"; c.lineWidth = 2;
        c.strokeRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      }
    }
    // robô (posição inicial)
    const s = a.inicio;
    c.save(); c.translate(s.x, s.y); c.rotate((s.ang * Math.PI) / 180);
    c.fillStyle = "rgba(143,214,81,0.35)"; c.strokeStyle = "#8fd651"; c.lineWidth = 0.8;
    c.fillRect(-7, -8, 17, 16); c.strokeRect(-7, -8, 17, 16);
    c.fillStyle = "#8fd651"; c.beginPath(); c.moveTo(14, 0); c.lineTo(8, -4); c.lineTo(8, 4); c.closePath(); c.fill();
    c.restore();
    void ESC;
  }
}

function objetosLadrilho(a: Arena): ObjetoArena[] {
  const out: ObjetoArena[] = [];
  a.ladrilhos.forEach((l, i) => {
    if (!l) return;
    const d = DEF.get(l.t);
    if (!d?.objetos) return;
    const cx = (i % a.colunas) * TAM + TAM / 2, cy = Math.floor(i / a.colunas) * TAM + TAM / 2;
    for (const o of d.objetos()) {
      let dx = (o as any).x - TAM / 2, dy = (o as any).y - TAM / 2;
      for (let k = 0; k < l.r; k++) [dx, dy] = [-dy, dx];
      out.push({ ...(o as any), x: cx + dx, y: cy + dy, ang: ((o as any).ang ?? 0) + l.r * 90 });
    }
  });
  return out;
}

function girarSala(s: Extract<ObjetoArena, { tipo: "sala" }>) {
  // gira entrada, saída e áreas no sentido horário pelos lados
  const lados: ("cima" | "direita" | "baixo" | "esquerda")[] = ["cima", "direita", "baixo", "esquerda"];
  const prox = (p: { lado: typeof lados[number]; pos: number }) => {
    const novo = lados[(lados.indexOf(p.lado) + 1) % 4];
    const comp = novo === "cima" || novo === "baixo" ? s.w : s.h;
    return { lado: novo, pos: Math.min(comp - 15, Math.max(15, p.pos)) };
  };
  s.entrada = prox(s.entrada);
  if (s.saida) s.saida = prox(s.saida);
  const cantos = ["ce", "cd", "bd", "be"] as const;
  s.areas = s.areas.map((ar) => ({ ...ar, canto: cantos[(cantos.indexOf(ar.canto) + 1) % 4] }));
}

export function vazia(c: number, l: number): Arena {
  return {
    versao_formato: 1, nome: "Minha pista", colunas: c, linhas: l,
    ladrilhos: Array.from({ length: c * l }, () => ({ t: ".", r: 0, n: 0 })),
    tracos: [], objetos: [], inicio: { x: 30, y: 30, ang: 0 },
  };
}

const arr = (v: number) => Math.round(v * 2) / 2;
