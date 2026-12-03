// Desenho 3D da simulação com three.js, pensado para celular: sem sombras, sem
// pós-processamento, materiais simples (Lambert) e desenho só quando algo mudou.
// Coordenadas: mundo (x, y no chão, z para cima) → three (x, z, y).

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ALTURA_NIVEL, TAM, type Robo } from "../tipos";
import type { Mundo } from "./mundo";
import { DEF } from "../pista/ladrilhos";
import { INFO_PECA, retChassi, ehSensor, portasRodas } from "../montagem/pecas";
import { dirLocal } from "./mundo";

export type ModoCamera = "cima" | "livre" | "seguir";

const COR_LED: Record<string, number> = {
  verde: 0x8fd651, vermelho: 0xff4d4d, vermelha: 0xff4d4d, azul: 0x4f8bff, amarelo: 0xffd23f, amarela: 0xffd23f,
  laranja: 0xff9a3c, roxo: 0xb57bff, branco: 0xffffff, ciano: 0x4fd6d0, rosa: 0xff7ac8,
};

export class Cena3D {
  renderer: THREE.WebGLRenderer;
  cena = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controles: OrbitControls;
  modo: ModoCamera = "cima";
  precisaDesenhar = true;
  indicadores = true;
  private arrastando = false;

  private arenaGrupo = new THREE.Group();
  private roboGrupo = new THREE.Group();
  private raiosGrupo = new THREE.Group();
  private textura: THREE.CanvasTexture | null = null;
  private bolas: THREE.Mesh[] = [];
  private gangorras: { i: number; malha: THREE.Object3D }[] = [];
  private rodas: { malha: THREE.Object3D; porta: string }[] = [];
  private ledsPecas = new Map<string, THREE.MeshBasicMaterial>();
  private garras = new Map<string, { esq: THREE.Object3D; dir: THREE.Object3D; braco?: THREE.Object3D }>();
  private servos = new Map<string, THREE.Object3D>();
  private ledsAtuador = new Map<string, THREE.MeshBasicMaterial>();
  private ledPlaca!: THREE.MeshBasicMaterial;
  private raiosLinha!: THREE.LineSegments;
  private manchas: THREE.Mesh[] = [];
  private sombra!: THREE.Mesh;
  private ultimoRobo = "";

  constructor(private pai: HTMLElement, private mundo: Mundo) {
    const toque = matchMedia("(pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !toque, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, toque ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    pai.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = "cena3d";
    this.cena.background = new THREE.Color(0x0c1a24);

    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 3000);
    this.controles = new OrbitControls(this.camera, this.renderer.domElement);
    this.controles.enableDamping = false;
    this.controles.maxPolarAngle = Math.PI * 0.48;
    this.controles.addEventListener("change", () => (this.precisaDesenhar = true));
    this.controles.addEventListener("start", () => { if (this.modo !== "livre") { this.arrastando = true; this.definirModo("livre"); this.arrastando = false; } });

    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x3a4a55, 2.2));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(-120, 300, -80);
    this.cena.add(sol);
    this.cena.add(this.arenaGrupo, this.roboGrupo, this.raiosGrupo);

    // sombra falsa embaixo do robô (um disco escuro): barato e ajuda a ver a altura
    this.sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    this.sombra.rotation.x = -Math.PI / 2;
    this.cena.add(this.sombra);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 2 * 64), 3));
    this.raiosLinha = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x4fd6d0, transparent: true, opacity: 0.85 }));
    this.raiosLinha.frustumCulled = false;
    this.raiosGrupo.add(this.raiosLinha);

    new ResizeObserver(() => this.redimensionar()).observe(pai);
    this.redimensionar();
  }

  redimensionar() {
    const w = Math.max(1, this.pai.clientWidth), h = Math.max(1, this.pai.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.modo === "cima") this.enquadrarCima();
    this.precisaDesenhar = true;
  }

  definirModo(m: ModoCamera) {
    this.modo = m;
    if (m === "cima") this.enquadrarCima();
    if (m === "livre" && this.mundo.arena && !this.arrastando) {
      // vista inclinada (3/4), boa para ver rampa, gangorra e altura dos objetos
      const W = this.mundo.arena.colunas * TAM, H = this.mundo.arena.linhas * TAM;
      const d = Math.max(W, H);
      this.controles.target.set(W / 2, 0, H / 2);
      this.camera.position.set(W / 2 - d * 0.15, d * 0.62, H / 2 + d * 0.78);
      this.controles.update();
    }
    this.precisaDesenhar = true;
  }

  private enquadrarCima() {
    if (!this.mundo.arena) return;
    const W = this.mundo.arena.colunas * TAM + 20, H = this.mundo.arena.linhas * TAM + 20;
    const fov = (this.camera.fov * Math.PI) / 180;
    const distH = H / 2 / Math.tan(fov / 2);
    const distW = W / 2 / Math.tan(fov / 2) / this.camera.aspect;
    const d = Math.max(distH, distW) * 1.02;
    const cx = W / 2 - 10, cz = H / 2 - 10;
    this.camera.position.set(cx, d, cz + d * 0.08);
    this.controles.target.set(cx, 0, cz);
    this.camera.lookAt(cx, 0, cz);
    this.controles.update();
  }

  // ------------------------------------------------------------------ arena
  construirArena() {
    const m = this.mundo, a = m.arena;
    limpar(this.arenaGrupo);
    this.bolas = []; this.gangorras = [];
    this.textura?.dispose();
    const tex = new THREE.CanvasTexture(m.piso.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.textura = tex;
    const W = a.colunas * TAM, H = a.linhas * TAM;

    // mesa embaixo da arena
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(W + 30, 2, H + 30), new THREE.MeshLambertMaterial({ color: 0x1b3140 }));
    mesa.position.set(W / 2, -1.6, H / 2);
    this.arenaGrupo.add(mesa);

    // chão plano (nível 0) com a imagem inteira
    const chaoMat = new THREE.MeshLambertMaterial({ map: tex, transparent: false, alphaTest: 0.5 });
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(W, H), chaoMat);
    chao.rotation.x = -Math.PI / 2;
    chao.position.set(W / 2, 0, H / 2);
    this.arenaGrupo.add(chao);

    const lateral = new THREE.MeshLambertMaterial({ color: 0xbfb8a8 });
    a.ladrilhos.forEach((l, i) => {
      if (!l) return;
      const c = i % a.colunas, r = Math.floor(i / a.colunas);
      const def = DEF.get(l.t);
      const base = l.n * ALTURA_NIVEL;
      if (!def?.relevo && l.n === 0) return;
      if (l.n > 0) {
        const bloco = new THREE.Mesh(new THREE.BoxGeometry(TAM, base, TAM), lateral);
        bloco.position.set(c * TAM + TAM / 2, base / 2 - 0.05, r * TAM + TAM / 2);
        this.arenaGrupo.add(bloco);
      }
      if (def?.relevo === "rampa") {
        const ang = Math.atan2(ALTURA_NIVEL, TAM);
        const comp = Math.hypot(TAM, ALTURA_NIVEL);
        const plano = ladrilhoTexturizado(tex, c, r, a.colunas, a.linhas, chaoMat, l.r, comp);
        const pivo = new THREE.Group();
        pivo.position.set(c * TAM + TAM / 2, base + ALTURA_NIVEL / 2 + 0.05, r * TAM + TAM / 2);
        pivo.rotation.y = (-l.r * Math.PI) / 2;
        plano.rotation.x = -Math.PI / 2 + ang;
        // a rotação x inclina o plano subindo para "cima" (v = 0) no sentido local
        pivo.add(plano);
        pivo.add(cunha(TAM, ALTURA_NIVEL, lateral));
        this.arenaGrupo.add(pivo);
      } else if (def?.relevo === "gangorra") {
        const pivo = new THREE.Group();
        pivo.position.set(c * TAM + TAM / 2, base + TAM / 2 * Math.tan((20 * Math.PI) / 180), r * TAM + TAM / 2);
        pivo.rotation.y = (-l.r * Math.PI) / 2;
        const balanco = new THREE.Group();
        const plano = ladrilhoTexturizado(tex, c, r, a.colunas, a.linhas, chaoMat, l.r, TAM);
        plano.rotation.x = -Math.PI / 2;
        balanco.add(plano);
        const tabua = new THREE.Mesh(new THREE.BoxGeometry(TAM, 1, TAM), lateral);
        tabua.position.y = -0.6;
        balanco.add(tabua);
        pivo.add(balanco);
        const apoio = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, TAM - 2, 3), new THREE.MeshLambertMaterial({ color: 0x7b4fd6 }));
        apoio.rotation.z = Math.PI / 2;
        apoio.position.y = -2.5;
        pivo.add(apoio);
        this.arenaGrupo.add(pivo);
        this.gangorras.push({ i, malha: balanco });
      } else {
        const plano = ladrilhoTexturizado(tex, c, r, a.colunas, a.linhas, chaoMat, 0, TAM);
        plano.rotation.x = -Math.PI / 2;
        plano.position.set(c * TAM + TAM / 2, base + 0.05, r * TAM + TAM / 2);
        this.arenaGrupo.add(plano);
      }
    });

    // sólidos (obstáculos, paredes da sala, pilares)
    for (const s of m.solidos) {
      if (s.tipo === "ret") {
        const b = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.altura, s.h), new THREE.MeshLambertMaterial({ color: new THREE.Color(s.cor) }));
        b.position.set(s.x, s.altura / 2 + baseEm(m, s.x, s.y), s.y);
        b.rotation.y = -s.ang;
        this.arenaGrupo.add(b);
      } else {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, s.altura, 20), new THREE.MeshLambertMaterial({ color: new THREE.Color(s.cor) }));
        c.position.set(s.x, s.altura / 2 + baseEm(m, s.x, s.y), s.y);
        this.arenaGrupo.add(c);
      }
    }
    for (const lb of m.lombadas) {
      const g = new THREE.CylinderGeometry(lb.h / 2, lb.h / 2, lb.w, 10, 1, false, 0, Math.PI);
      const mm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf6f3ea }));
      mm.rotation.set(0, -(lb.ang * Math.PI) / 180, Math.PI / 2, "YXZ");
      mm.scale.set(1, 1, 0.6);
      mm.position.set(lb.x, baseEm(m, lb.x, lb.y), lb.y);
      this.arenaGrupo.add(mm);
    }
    // bolas (vítimas)
    for (const b of m.bolas) {
      const cor = b.cor === "prata" ? 0xdfe5ec : b.cor === "preta" ? 0x1d1d22 : b.cor === "azul" ? 0x3a6fe0 : b.cor === "vermelha" ? 0xe04040 : 0xf0c020;
      const mat = b.cor === "prata" ? new THREE.MeshPhongMaterial({ color: cor, shininess: 90, specular: 0xffffff }) : new THREE.MeshLambertMaterial({ color: cor });
      const malha = new THREE.Mesh(new THREE.SphereGeometry(b.r, 16, 12), mat);
      this.arenaGrupo.add(malha);
      this.bolas.push(malha);
    }
    if (this.modo === "cima") this.enquadrarCima();
    this.precisaDesenhar = true;
  }

  // ------------------------------------------------------------------ robô
  construirRobo(r: Robo) {
    limpar(this.roboGrupo);
    this.rodas = []; this.ledsPecas.clear(); this.garras.clear(); this.servos.clear(); this.ledsAtuador.clear();
    this.ultimoRobo = JSON.stringify(r);
    const corpo = new THREE.Group();
    this.roboGrupo.add(corpo);
    const raio = r.roda / 2;
    const ch = retChassi(r);
    const petroleo = new THREE.MeshLambertMaterial({ color: 0x23404f });
    const creme = new THREE.MeshLambertMaterial({ color: 0xefe9dc });
    const lima = new THREE.MeshLambertMaterial({ color: 0x8fd651 });
    const pneu = new THREE.MeshLambertMaterial({ color: 0x2a2d33 });

    // chassi (placa) — em three: x = frente, z = direita
    const alt = raio + 0.2;
    const placa = new THREE.Mesh(new THREE.BoxGeometry(ch.xmax - ch.xmin, 0.6, ch.ymax - ch.ymin), petroleo);
    placa.position.set((ch.xmin + ch.xmax) / 2, alt, 0);
    corpo.add(placa);

    // tijolo EV42
    const tijolo = new THREE.Group();
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, Math.min(8, r.largura - 3.5)), creme);
    caixa.position.y = 1.6;
    tijolo.add(caixa);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshBasicMaterial({ color: 0x4fd6d0 }));
    tela.rotation.x = -Math.PI / 2; tela.rotation.z = Math.PI / 2;
    tela.position.set(0.8, 3.22, 0);
    tijolo.add(tela);
    this.ledPlaca = new THREE.MeshBasicMaterial({ color: 0x8fd651 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 2.4), this.ledPlaca);
    led.position.set(-1.9, 3.25, 0);
    tijolo.add(led);
    tijolo.position.set((ch.xmin + ch.xmax) / 2 - 1, alt + 0.3, 0);
    corpo.add(tijolo);

    // rodas
    const fazerRoda = (x: number, z: number, porta: string) => {
      const g = new THREE.Group();
      const pn = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, 2.2, 18), pneu);
      pn.rotation.x = Math.PI / 2;
      g.add(pn);
      const cubo = new THREE.Mesh(new THREE.BoxGeometry(raio * 1.2, raio * 0.35, 2.3), lima);
      g.add(cubo);
      g.position.set(x, raio, z);
      corpo.add(g);
      this.rodas.push({ malha: g, porta });
    };
    const zr = r.largura / 2;
    const pr = portasRodas(r);
    // motor grande (roxo) colado em cada roda
    const roxo = new THREE.MeshLambertMaterial({ color: 0x7b4fd6 });
    const motorEm = (x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 2.6), roxo);
      m.position.set(x, raio, z - Math.sign(z) * 2.6);
      corpo.add(m);
    };
    if (r.chassi === "dif2") {
      fazerRoda(0, -zr, pr[0]); fazerRoda(0, zr, pr[1]);
      motorEm(0, -zr); motorEm(0, zr);
      const boba = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: 0xc9ced6 }));
      boba.position.set(ch.xmin + 2, 1, 0);
      corpo.add(boba);
    } else if (r.chassi === "dif4" || r.chassi === "omni") {
      const xf = ch.xmax - raio - 0.5, xt = ch.xmin + raio + 0.5;
      if (r.chassi === "omni") {
        fazerRoda(xf, -zr, pr[0]); fazerRoda(xf, zr, pr[1]); fazerRoda(xt, -zr, pr[2]); fazerRoda(xt, zr, pr[3]);
        motorEm(xf, -zr); motorEm(xf, zr); motorEm(xt, -zr); motorEm(xt, zr);
      } else {
        fazerRoda(xf, -zr, pr[0]); fazerRoda(xf, zr, pr[1]); fazerRoda(xt, -zr, pr[0]); fazerRoda(xt, zr, pr[1]);
        motorEm((xf + xt) / 2, -zr); motorEm((xf + xt) / 2, zr);
      }
    } else {
      for (const [z, porta] of [[-zr, pr[0]], [zr, pr[1]]] as [number, string][]) {
        const esteira = new THREE.Mesh(new THREE.BoxGeometry(ch.xmax - ch.xmin, raio * 2, 2.6), pneu);
        esteira.position.set((ch.xmin + ch.xmax) / 2, raio, z);
        corpo.add(esteira);
        const marca = new THREE.Mesh(new THREE.BoxGeometry(1, raio * 2 + 0.1, 2.7), lima);
        marca.position.set(0, raio, z);
        corpo.add(marca);
        this.rodas.push({ malha: marca, porta });
      }
    }

    // peças
    for (const p of r.pecas) {
      const info = INFO_PECA[p.tipo];
      const g = new THREE.Group();
      g.position.set(p.x, alt + 0.3, p.y);
      g.rotation.y = -dirLocal(p.dir);
      const mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(info.cor) });
      if (p.dir === "baixo") {
        // sensor olhando para o chão: fica pendurado embaixo da placa
        const corpoS = new THREE.Mesh(new THREE.BoxGeometry(info.w, alt - 0.7, info.h), mat);
        corpoS.position.y = -(alt - 0.7) / 2 - 0.3;
        g.add(corpoS);
      } else if (p.tipo === "garra" || p.tipo === "braco_garra") {
        const braco = new THREE.Group();
        const haste = new THREE.Mesh(new THREE.BoxGeometry(info.w * 0.6, 1, 2), mat);
        haste.position.x = info.w * 0.3;
        braco.add(haste);
        const dedo = () => { const d = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(4, 2.5, 0.6), lima); m.position.x = 2; d.add(m); return d; };
        const esq = dedo(), dir = dedo();
        esq.position.set(info.w * 0.55, -1.5, -1.8); dir.position.set(info.w * 0.55, -1.5, 1.8);
        braco.add(esq, dir);
        g.add(braco);
        g.position.y = alt - 0.2;
        this.garras.set(p.id, { esq, dir, braco: p.tipo === "braco_garra" ? braco : undefined });
      } else if (p.tipo === "cacamba") {
        const fundo = new THREE.Mesh(new THREE.BoxGeometry(5, 0.5, info.h), mat);
        fundo.position.set(2.5, -alt + 1, 0);
        const lado1 = new THREE.Mesh(new THREE.BoxGeometry(5, 2.5, 0.5), mat); lado1.position.set(2.5, -alt + 2.2, -info.h / 2);
        const lado2 = lado1.clone(); lado2.position.z = info.h / 2;
        g.add(fundo, lado1, lado2);
      } else if (p.tipo === "alca") {
        const arco = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.5, 6, 16, Math.PI), new THREE.MeshLambertMaterial({ color: 0x9aa3ad }));
        arco.rotation.y = Math.PI / 2;
        arco.position.y = 3;
        g.add(arco);
      } else if (p.tipo === "led") {
        const m2 = new THREE.MeshBasicMaterial({ color: 0x333333 });
        const bola = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), m2);
        bola.position.y = 0.8;
        g.add(bola);
        this.ledsAtuador.set(p.id, m2);
      } else if (p.tipo === "servo") {
        const caixaS = new THREE.Mesh(new THREE.BoxGeometry(info.w, 2, info.h), mat);
        caixaS.position.y = 1;
        const chifre = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.4, 0.8), lima);
        chifre.position.x = 1.5;
        const eixo = new THREE.Group(); eixo.position.y = 2.2; eixo.add(chifre);
        g.add(caixaS, eixo);
        this.servos.set(p.id, eixo);
      } else {
        const altura = p.tipo === "ultrassom" ? 2.6 : 1.8;
        const corpoP = new THREE.Mesh(new THREE.BoxGeometry(info.w, altura, info.h), mat);
        corpoP.position.y = altura / 2;
        g.add(corpoP);
        if (p.tipo === "ultrassom") {
          for (const z of [-1.1, 1.1]) {
            const olho = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 12), new THREE.MeshLambertMaterial({ color: 0xdfe3e8 }));
            olho.rotation.z = Math.PI / 2;
            olho.position.set(info.w / 2 + 0.2, altura / 2, z);
            g.add(olho);
          }
        }
      }
      if (ehSensor(p.tipo)) {
        // LED que acende quando o sensor está "vendo" algo
        const m2 = new THREE.MeshBasicMaterial({ color: 0x3b2222 });
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), m2);
        l.position.set(-info.w / 2 + 0.5, 0.6, 0);
        if (p.dir === "baixo") l.position.y = 0.2;
        else l.position.y = (p.tipo === "ultrassom" ? 2.6 : 1.8) + 0.3;
        g.add(l);
        this.ledsPecas.set(p.id, m2);
      }
      corpo.add(g);
    }
    // manchas do sensor de cor no chão
    for (const mm of this.manchas) this.raiosGrupo.remove(mm);
    this.manchas = [];
    this.sombra.scale.set(Math.max(ch.xmax - ch.xmin, r.largura) * 0.6, Math.max(ch.xmax - ch.xmin, r.largura) * 0.6, 1);
    this.precisaDesenhar = true;
  }

  // ------------------------------------------------------------------ quadro
  atualizar() {
    const m = this.mundo;
    if (!m.robo) return;
    if (JSON.stringify(m.robo) !== this.ultimoRobo) this.construirRobo(m.robo);
    const g = this.roboGrupo;
    g.position.set(m.x, m.zVisual, m.y);
    g.rotation.set(m.rolagem, -m.ang, m.inclinacao, "YZX");
    this.sombra.position.set(m.x, Math.max(0, m.caindo > 0 ? -100 : m.z) + 0.08, m.y);
    this.sombra.visible = m.caindo === 0;

    for (const r of this.rodas) {
      const mot = m.motores.get(r.porta);
      if (mot) r.malha.rotation.z = (-mot.graus * Math.PI) / 180;
    }
    for (const [id, gr] of this.garras) {
      const est = m.garras.get(id);
      const abre = est ? (1 - est.anim) * 0.5 : 0.5;
      gr.esq.rotation.y = abre; gr.dir.rotation.y = -abre;
      const br = m.bracos.get(id);
      if (gr.braco && br) gr.braco.rotation.z = br.anim * 0.9;
    }
    for (const [id, eixo] of this.servos) eixo.rotation.y = (-(m.servos.get(id)?.angulo ?? 0) * Math.PI) / 180;
    for (const [id, mat] of this.ledsAtuador) { const c = m.leds.get(id); mat.color.setHex(c ? COR_LED[c] ?? 0xffffff : 0x333333); }
    this.ledPlaca.color.setHex(COR_LED[m.ledPlaca] ?? 0x8fd651);

    m.bolas.forEach((b, i) => {
      const malha = this.bolas[i];
      if (!malha) return;
      malha.visible = !b.resgatada;
      malha.position.set(b.x, b.z + b.r, b.y);
    });
    for (const gg of this.gangorras) {
      const s = m.gangorras.get(gg.i) ?? 1;
      gg.malha.rotation.x = s * (20 * Math.PI) / 180;
    }

    // LEDs dos sensores e raios
    const pos = this.raiosLinha.geometry.getAttribute("position") as THREE.BufferAttribute;
    let k = 0;
    const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      if (k >= pos.count - 1) return;
      pos.setXYZ(k++, ax, az, ay); pos.setXYZ(k++, bx, bz, by);
    };
    let iMancha = 0;
    for (const p of m.robo.pecas) {
      if (!ehSensor(p.tipo)) continue;
      const l = m.lerSensor(p);
      this.ledsPecas.get(p.id)?.color.setHex(l.ativo ? 0xff3b3b : 0x3b2222);
      if (!this.indicadores) continue;
      const [sx, sy] = m.posPeca(p);
      const h = m.zVisual + m.robo.roda / 2 + 2;
      const a = m.ang + dirLocal(p.dir);
      if (p.tipo === "ultrassom") {
        const d = Math.min(Number(l.valor), 100);
        for (const da of [-15, 15]) { const aa = a + (da * Math.PI) / 180; seg(sx, sy, h, sx + Math.cos(aa) * d, sy + Math.sin(aa) * d, h); }
        seg(sx, sy, h, sx + Math.cos(a) * d, sy + Math.sin(a) * d, h);
      } else if (p.tipo === "ir_dist" || p.tipo === "obstaculo") {
        const max = p.tipo === "ir_dist" ? 80 : 12;
        const d = p.tipo === "ir_dist" ? Math.min(Number(l.valor), max) : m.raio(sx, sy, a, max, 4);
        seg(sx, sy, h, sx + Math.cos(a) * d, sy + Math.sin(a) * d, h);
      } else if (p.dir === "baixo") {
        const pontos: [number, number][] = [];
        if (p.tipo === "barra") {
          const n = p.n ?? 5, esp = n >= 8 ? 0.95 : 1.25;
          for (let i = 0; i < n; i++) pontos.push(m.local(p.x, p.y + (i - (n - 1) / 2) * esp));
        } else pontos.push([sx, sy]);
        for (const [px, py] of pontos) {
          let mm = this.manchas[iMancha];
          if (!mm) {
            mm = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 12), new THREE.MeshBasicMaterial({ color: 0xff3b3b, depthTest: false, transparent: true }));
            mm.rotation.x = -Math.PI / 2;
            mm.renderOrder = 5;
            this.raiosGrupo.add(mm);
            this.manchas[iMancha] = mm;
          }
          mm.visible = true;
          const z = m.alturaEm(px, py);
          mm.position.set(px, (isFinite(z) ? z : 0) + 0.15, py);
          iMancha++;
        }
      }
    }
    for (let i = iMancha; i < this.manchas.length; i++) this.manchas[i].visible = false;
    for (let i = k; i < pos.count; i++) pos.setXYZ(i, 0, -1000, 0);
    pos.needsUpdate = true;
    this.raiosLinha.visible = this.indicadores;

    if (this.modo === "seguir") {
      const atras = 45, cima = 32;
      this.camera.position.set(m.x - Math.cos(m.ang) * atras, m.zVisual + cima, m.y - Math.sin(m.ang) * atras);
      this.camera.lookAt(m.x + Math.cos(m.ang) * 20, m.zVisual, m.y + Math.sin(m.ang) * 20);
    }
    this.precisaDesenhar = true;
  }

  desenhar() {
    if (!this.precisaDesenhar) return;
    this.precisaDesenhar = false;
    this.renderer.render(this.cena, this.camera);
  }

  /** Ponto do chão (x, y em cm) embaixo de um toque na tela. */
  pontoNoChao(clientX: number, clientY: number, altura = 0): [number, number] | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -altura), p)) return null;
    return [p.x, p.z];
  }

  /** Foto da cena (para o relatório). */
  foto(): string {
    this.renderer.render(this.cena, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.82);
  }
}

function baseEm(m: Mundo, x: number, y: number) {
  const h = m.alturaEm(x, y);
  return isFinite(h) ? h : 0;
}

/** Plano com o pedaço da textura do ladrilho (c, r). */
function ladrilhoTexturizado(tex: THREE.Texture, c: number, r: number, cols: number, lins: number, mat: THREE.Material, rot = 0, comp = TAM): THREE.Mesh {
  const g = new THREE.PlaneGeometry(TAM, comp);
  // UV do ladrilho dentro da imagem inteira; a textura do chão está "em pé" (v para cima)
  const u0 = c / cols, u1 = (c + 1) / cols;
  const v0 = 1 - (r + 1) / lins, v1 = 1 - r / lins;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  // cantos do plano (antes de girar): 0 = (-x,+y) 1 = (+x,+y) 2 = (-x,-y) 3 = (+x,-y)
  const cantos: [number, number][] = [[u0, v1], [u1, v1], [u0, v0], [u1, v0]];
  // o grupo do ladrilho é girado por "rot"; giramos os UV ao contrário para a imagem não girar
  const ordem = [0, 1, 3, 2];
  for (let i = 0; i < 4; i++) {
    const idx = ordem[i];
    const src = ordem[(i + rot) % 4];
    uv.setXY(idx, cantos[src][0], cantos[src][1]);
  }
  void tex;
  return new THREE.Mesh(g, mat);
}

/** Cunha embaixo da rampa (para não parecer uma folha voando). */
function cunha(comp: number, alt: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(comp / 2, -alt / 2);
  s.lineTo(-comp / 2, -alt / 2);
  s.lineTo(-comp / 2, alt / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: comp - 0.4, bevelEnabled: false });
  g.translate(0, 0, -(comp - 0.4) / 2);
  const m = new THREE.Mesh(g, mat);
  // a rampa sobe para "cima" no sentido local (v = 0), que em three é -z: giramos a cunha
  m.rotation.y = -Math.PI / 2;
  m.position.y = -0.2;
  return m;
}

function limpar(g: THREE.Object3D) {
  for (const c of [...g.children]) {
    g.remove(c);
    c.traverse((o: any) => { o.geometry?.dispose?.(); });
  }
}
