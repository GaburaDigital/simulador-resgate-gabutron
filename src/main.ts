// Ponto de partida do simulador: junta montagem, programação, pista e simulação,
// roda o laço (física em passo fixo + programa do aluno) e cuida dos diálogos.

import "@fontsource/baloo-2/latin-700.css";
import "@fontsource/baloo-2/latin-800.css";
import "@fontsource/nunito/latin-400.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./estilo.css";

import { Mundo } from "./simulador/mundo";
import { Cena3D, type ModoCamera } from "./simulador/cena3d";
import { EditorMontagem } from "./montagem/editor_montagem";
import { EditorPista } from "./pista/editor_pista";
import { PISTAS } from "./pista/pistas_prontas";
import { Programacao, carregarMotor } from "./programacao/editores";
import { criarExtensoes } from "./programacao/extensao";
import { EXEMPLOS } from "./programacao/exemplos";
import { TelaEV42 } from "./interface/ev42";
import { gerarRelatorio, capturarBlocos } from "./interface/relatorio";
import { Som } from "./nucleo/som";
import { carregarLocal, salvarLocal, projetoNovo, baixar, abrirArquivo, nomeArquivo } from "./nucleo/projeto";
import { INFO_PECA, ehSensor } from "./montagem/pecas";
import type { Projeto } from "./tipos";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const PASSO = 1 / 120; // passo fixo da física (s)

let projeto: Projeto = carregarLocal();
const som = new Som();
som.ligado = projeto.config.som;

const mundo = new Mundo();
mundo.config = projeto.config;
mundo.carregarArena(projeto.arena);
mundo.carregarRobo(projeto.robo);

const cena = new Cena3D($("#cena"), mundo);
cena.indicadores = projeto.config.indicadores;
cena.construirArena();
cena.construirRobo(projeto.robo);

const tela = new TelaEV42($("#ev42tela"), $("#ev42led"), som);
const extensoes = criarExtensoes(mundo, tela, () => {});

// ------------------------------------------------------------------ avisos
let timerAviso: ReturnType<typeof setTimeout> | undefined;
function aviso(texto: string, tipo: "erro" | "ok" = "ok") {
  const a = $("#aviso");
  a.textContent = texto;
  a.dataset.tipo = tipo;
  a.classList.add("visivel");
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => a.classList.remove("visivel"), tipo === "erro" ? 6000 : 3200);
}

function salvar() { salvarLocal(projeto); }

/** Pergunta sim/não dentro da página (o confirm() do navegador falha em alguns aparelhos). */
function confirmar(texto: string): Promise<boolean> {
  const d = $<HTMLDialogElement>("#dlgConfirmar");
  $("#txtConfirmar").textContent = texto;
  d.showModal();
  return new Promise((ok) => {
    const fim = (v: boolean) => { d.close(); ok(v); };
    $("#btSim").onclick = () => fim(true);
    $("#btNao").onclick = () => fim(false);
    d.oncancel = () => ok(false);
  });
}

// ------------------------------------------------------------------ abas
const ehCelular = () => matchMedia("(max-width: 899px)").matches;
function abrirAba(aba: string) {
  if (!ehCelular() && aba === "simular") aba = ($(".app").dataset.aba === "simular" ? "montar" : $(".app").dataset.aba) ?? "montar";
  $(".app").dataset.aba = aba;
  document.querySelectorAll<HTMLButtonElement>(".abas [data-aba]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === aba)));
  prog.fecharPaleta();
  if (aba === "programar") { void prog.mostrar(prog.modo); requestAnimationFrame(() => prog.redimensionar()); }
  if (aba === "pista") requestAnimationFrame(() => editorPista.desenhar());
  if (aba === "montar") requestAnimationFrame(() => montagem.desenhar());
  cena.redimensionar();
}
document.querySelectorAll<HTMLButtonElement>(".abas [data-aba]").forEach((b) => (b.onclick = () => abrirAba(b.dataset.aba!)));

// ------------------------------------------------------------------ montagem
const montagem = new EditorMontagem($("#pnMontar"), projeto.robo, (r) => {
  if (rodando) parar("parado");
  projeto.robo = r;
  mundo.carregarRobo(r);
  cena.construirRobo(r);
  atualizarLeituras(true);
  salvar();
});

// ------------------------------------------------------------------ pista
const editorPista = new EditorPista($("#pnPista"), projeto.arena, (a) => {
  if (rodando) parar("parado");
  projeto.arena = a;
  trocarArena();
  salvar();
});

function trocarArena() {
  mundo.carregarArena(projeto.arena);
  cena.construirArena();
  atualizarSelPista();
  atualizarLeituras(true);
}

const selPista = $<HTMLSelectElement>("#selPista");
function atualizarSelPista() {
  const atual = PISTAS.find((p) => p.criar().nome === projeto.arena.nome);
  selPista.innerHTML = PISTAS.map((p) => `<option value="${p.id}">${p.nome}</option>`).join("") + (atual ? "" : `<option value="__minha">✏️ ${escaparTexto(projeto.arena.nome)}</option>`);
  selPista.value = atual?.id ?? "__minha";
}
selPista.onchange = () => {
  const p = PISTAS.find((x) => x.id === selPista.value);
  if (!p) return;
  if (rodando) parar("parado");
  projeto.arena = p.criar();
  editorPista.definirArena(projeto.arena);
  trocarArena();
  salvar();
};
atualizarSelPista();

// ------------------------------------------------------------------ programação
const prog = new Programacao({
  areaBlocos: $("#areaBlocos"),
  areaTexto: $("#areaTexto"),
  extensoes,
  codigo: projeto.programa,
  aoMudar: (c) => { projeto.programa = c; salvar(); },
  aviso,
});
prog.modo = projeto.editor;
document.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach((b) => {
  b.onclick = async () => {
    await prog.mostrar(b.dataset.modo as "blocos" | "texto");
    projeto.editor = prog.modo;
    marcarModo();
    salvar();
  };
});
function marcarModo() {
  document.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach((b) => b.classList.toggle("ativo", b.dataset.modo === prog.modo));
}
marcarModo();

const selExemplo = $<HTMLSelectElement>("#selExemplo");
selExemplo.innerHTML += EXEMPLOS.map((e) => `<option value="${e.id}">${e.nome}</option>`).join("");
selExemplo.onchange = async () => {
  const ex = EXEMPLOS.find((e) => e.id === selExemplo.value);
  selExemplo.value = "";
  if (!ex) return;
  if (!(await confirmar(`Trocar o seu programa pelo exemplo "${ex.nome}"? O robô precisa de: ${ex.precisa}`))) return;
  prog.definir(ex.codigo);
  aviso(`Exemplo carregado. Precisa de: ${ex.precisa}`);
};

// ajuda: lista de funções do robô
$("#btAjuda").onclick = () => {
  const aj = $("#ajuda");
  aj.hidden = !aj.hidden;
  if (!aj.hidden && !aj.childElementCount) montarAjuda(aj);
  $("#btAjuda").classList.toggle("ativo", !aj.hidden);
};
function montarAjuda(aj: HTMLElement) {
  const h = document.createElement("h3");
  h.textContent = "Funções da EV42";
  aj.appendChild(h);
  const p = document.createElement("p");
  p.className = "dica";
  p.textContent = "Motores usam letras (\"A\" a \"H\"); sensores usam números (1 a 8), como na aba Montar. No texto, escreva igual aos exemplos. Também valem os blocos de Eventos, Controle e Operadores.";
  aj.appendChild(p);
  for (const e of extensoes) {
    const t = document.createElement("h4");
    t.textContent = e.names.pt;
    aj.appendChild(t);
    if (e.events?.length) {
      for (const ev of e.events) {
        const li = document.createElement("div");
        li.className = "fn";
        li.innerHTML = `<code></code><span></span>`;
        li.firstElementChild!.textContent = `quando ${ev.names.pt} faca ... fim`;
        li.lastElementChild!.textContent = ev.id === "bump" ? "Acontece quando o robô bate em algo." : "Acontece quando você toca na placa EV42 da simulação.";
        aj.appendChild(li);
      }
    }
    for (const m of e.modules as any[]) for (const f of m.functions) {
      const li = document.createElement("div");
      li.className = "fn";
      const args = (f.params ?? []).map((pp: any) => (pp.type === "string" ? `"${pp.default ?? ""}"` : pp.type === "number" ? String(pp.default ?? 0) : '"Olá"')).join(", ");
      li.innerHTML = `<code></code><span></span>`;
      li.firstElementChild!.textContent = `${m.names.pt}.${f.names.pt}(${args})`;
      const bloco = (f.block?.pt ?? "").replace(/\{(\d)\}/g, (_: string, i: string) => { const pp = f.params[Number(i)]; return pp?.default !== undefined ? `[${pp.default}]` : "[…]"; });
      li.lastElementChild!.textContent = bloco + (f.returns ? " → devolve um valor" : "");
      aj.appendChild(li);
    }
  }
}

// ------------------------------------------------------------------ simulação
let vm: any = null;
let rodando = false;
let velocidade = 1;
let ultimaBatida = -10;
let ultimoErroLinha: any = null;

mundo.eventos = {
  batida: () => {
    if (!rodando) return;
    if (mundo.tempo - ultimaBatida > 1.2) {
      ultimaBatida = mundo.tempo;
      som.batida();
      tela.gabutron("batida");
      vm?.emit?.("bump");
    }
  },
  queda: () => { som.queda(); tela.gabutron("queda"); },
  resgate: (cor, area) => {
    const certo = (cor === "prata" && area === "verde") || (cor === "preta" && area === "vermelha");
    som.resgate();
    tela.gabutron(certo ? "certo" : "trocado");
    aviso(certo ? `Vítima ${cor === "prata" ? "viva" : "morta"} resgatada na área ${area}! ×1,3` : `Vítima na área ${area}: na OBR vale ×1,1 (área trocada).`);
  },
};

function botoesRodar() {
  document.querySelectorAll<HTMLButtonElement>("[data-rodar]").forEach((b) => {
    b.textContent = rodando ? "■ Parar" : "▶ Rodar";
    b.classList.toggle("parar", rodando);
  });
  $("#cena").classList.toggle("rodando", rodando);
}

async function rodar() {
  som.desbloquear();
  if (rodando) { parar("parado"); return; }
  esconderErro();
  const codigo = prog.sincronizarDoAtual();
  projeto.programa = codigo;
  salvar();
  let P: any;
  try { P = await carregarMotor(); } catch (e: any) { aviso(e.message, "erro"); return; }
  mundo.reiniciar();
  vm = P.create({
    lang: "pt", limits: "livre", maxLimits: "livre", tone: "zoeira",
    extensions: extensoes, stepsPerFrame: 400,
    host: {
      print: (t: string) => tela.escrever(String(t)),
      error: (d: any) => erroPrograma(d),
      ask: () => "",
    },
  });
  const erros = vm.load(codigo);
  if (erros.length) { erroPrograma(erros[0]); vm = null; return; }
  tela.reiniciar();
  tela.gabutron("rodar");
  som.inicio();
  ultimaBatida = -10;
  vm.start();
  rodando = true;
  botoesRodar();
  if (ehCelular()) abrirAba("simular");
}

function parar(motivo: "parado" | "fim" | "erro") {
  if (vm) { try { vm.stop(); } catch { /* já parou */ } }
  vm = null;
  mundo.pararMotores();
  for (const m of mundo.motores.values()) m.vel = 0;
  som.motores(0);
  if (rodando && motivo !== "erro") tela.gabutron(motivo);
  rodando = false;
  botoesRodar();
}

function erroPrograma(d: any) {
  const linha = d?.range?.start?.line;
  const partes = d?.parts;
  let texto = partes ? [partes.what, partes.why, partes.fix].filter(Boolean).join(" ") : String(d?.text ?? d);
  // erros das funções do robô chegam com o texto da exceção
  const m = /PS-E021/.test(d?.code ?? "") && /(?:recusou|refused|rechazó)[^:]*:\s*(.*)$/s.exec(d?.text ?? "");
  if (m) texto = m[1].trim();
  mostrarErro(`${linha ? `Linha ${linha}: ` : ""}${texto}`);
  ultimoErroLinha = d;
  if (d?.from !== undefined) prog.marcarLinha({ from: d.from, to: d.to ?? d.from });
  tela.gabutron("erro");
  som.erro();
  parar("erro");
}

function mostrarErro(t: string) {
  const box = $(".sim-erro");
  (box.querySelector(".sim-erro-texto") as HTMLElement).textContent = t;
  box.hidden = false;
  aviso(t, "erro");
}
function esconderErro() { $(".sim-erro").hidden = true; prog.marcarLinha(null); ultimoErroLinha = null; }
($(".sim-erro button") as HTMLButtonElement).onclick = esconderErro;
void ultimoErroLinha;

document.querySelectorAll<HTMLButtonElement>("[data-rodar]").forEach((b) => (b.onclick = () => void rodar()));
$("#btReiniciar").onclick = () => {
  if (rodando) parar("parado");
  mundo.reiniciar();
  tela.gabutron("pronto");
  atualizarLeituras(true);
};
$("#btGirarRobo").onclick = () => {
  if (rodando) return;
  mundo.ang += Math.PI / 12;
  atualizarLeituras(true);
};
$<HTMLSelectElement>("#selVel").onchange = (e) => { velocidade = Number((e.target as HTMLSelectElement).value); };
$("#ev42").onclick = () => { som.desbloquear(); if (rodando) vm?.emit?.("ev42_button"); else tela.gabutron("pronto"); };

document.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((b) => (b.onclick = () => {
  cena.definirModo(b.dataset.cam as ModoCamera);
  marcarCamera();
}));
function marcarCamera() { document.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((x) => x.classList.toggle("ativo", x.dataset.cam === cena.modo)); }
cena.controles.addEventListener("start", () => marcarCamera());
$("#btIndicadores").onclick = () => definirIndicadores(!cena.indicadores);
function definirIndicadores(v: boolean) {
  cena.indicadores = v;
  projeto.config.indicadores = v;
  $("#btIndicadores").classList.toggle("ativo", v);
  cena.atualizar();
  salvar();
}
$("#btIndicadores").classList.toggle("ativo", cena.indicadores);

// arrastar o robô parado (para calibrar e testar sensores)
let arrastandoRobo: { dx: number; dy: number } | null = null;
const tela3d = cena.renderer.domElement;
tela3d.addEventListener("pointerdown", (e) => {
  if (rodando || mundo.caindo) return;
  const p = cena.pontoNoChao(e.clientX, e.clientY, mundo.z);
  if (!p) return;
  if (Math.hypot(p[0] - mundo.x, p[1] - mundo.y) < 12) {
    arrastandoRobo = { dx: mundo.x - p[0], dy: mundo.y - p[1] };
    cena.controles.enabled = false;
    tela3d.setPointerCapture(e.pointerId);
    e.stopPropagation();
  }
}, { capture: true });
tela3d.addEventListener("pointermove", (e) => {
  if (!arrastandoRobo) return;
  const p = cena.pontoNoChao(e.clientX, e.clientY, mundo.z);
  if (!p) return;
  const W = mundo.arena.colunas * 30, H = mundo.arena.linhas * 30;
  mundo.x = Math.max(0, Math.min(W, p[0] + arrastandoRobo.dx));
  mundo.y = Math.max(0, Math.min(H, p[1] + arrastandoRobo.dy));
  const h = mundo.alturaEm(mundo.x, mundo.y);
  if (isFinite(h)) { mundo.z = h; mundo.zVisual = h; }
  atualizarLeituras(true);
});
const soltarRobo = () => { if (arrastandoRobo) { arrastandoRobo = null; cena.controles.enabled = true; } };
tela3d.addEventListener("pointerup", soltarRobo);
tela3d.addEventListener("pointercancel", soltarRobo);

// ------------------------------------------------------------------ leituras dos sensores
const leiturasEl = $("#leituras");
let ultimaLeitura = 0;
function atualizarLeituras(forcar = false) {
  const agora = performance.now();
  if (!forcar && agora - ultimaLeitura < 110) return;
  ultimaLeitura = agora;
  const linhas: string[] = [];
  for (const p of mundo.robo.pecas) {
    if (!ehSensor(p.tipo)) continue;
    const l = mundo.lerSensor(p);
    linhas.push(`<div class="leitura ${l.ativo ? "ativo" : ""}"><i></i><b>${p.porta}</b><span>${escaparTexto(INFO_PECA[p.tipo].curto ?? INFO_PECA[p.tipo].nome)}</span><em>${escaparTexto(l.texto)}</em></div>`);
  }
  for (const m of mundo.motores.values()) {
    linhas.push(`<div class="leitura motor"><i></i><b>${m.porta}</b><span>Motor</span><em>${Math.round(m.potencia)}% · ${Math.round(m.graus)}°</em></div>`);
  }
  leiturasEl.innerHTML = linhas.join("");
  $("#tempo").textContent = `${mundo.tempo.toFixed(1).replace(".", ",")} s`;
  if (forcar) cena.atualizar();
}

// ------------------------------------------------------------------ laço principal
let ultimo = performance.now();
function quadro(t: number) {
  const dt = Math.min(0.05, Math.max(0, (t - ultimo) / 1000));
  ultimo = t;
  if (rodando || mundo.caindo > 0) {
    const total = dt * velocidade;
    const n = Math.max(1, Math.round(total / PASSO));
    const h = total / n;
    for (let i = 0; i < n; i++) {
      mundo.passo(h);
      if (rodando && vm) {
        vm.step(h);
        if (!vm) break;
        if (!vm.running) { parar("fim"); break; }
      }
    }
    cena.atualizar();
    atualizarLeituras();
    let soma = 0;
    for (const m of mundo.motores.values()) soma += Math.abs(m.vel);
    som.motores(rodando ? soma / Math.max(1, mundo.motores.size) : 0);
  }
  cena.desenhar();
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);

// ------------------------------------------------------------------ diálogos
const dlgProjeto = $<HTMLDialogElement>("#dlgProjeto");
$("#btProjeto").onclick = () => dlgProjeto.showModal();
dlgProjeto.querySelectorAll<HTMLButtonElement>("[data-acao]").forEach((b) => (b.onclick = async () => {
  const acao = b.dataset.acao;
  if (acao === "salvar") {
    projeto.programa = prog.sincronizarDoAtual();
    projeto.salvoEm = new Date().toISOString();
    baixar(nomeArquivo(projeto, "gabutron.json"), JSON.stringify(projeto, null, 1));
    aviso("Projeto baixado! Guarde o arquivo.");
    dlgProjeto.close();
  } else if (acao === "abrir") {
    try {
      const p = await abrirArquivo();
      carregarProjeto(p);
      aviso("Projeto aberto!");
      dlgProjeto.close();
    } catch (e: any) { aviso(e.message, "erro"); }
  } else if (acao === "novo") {
    dlgProjeto.close();
    if (!(await confirmar("Começar do zero? O projeto atual será apagado deste aparelho (baixe antes se quiser guardar)."))) return;
    const aluno = projeto.aluno;
    carregarProjeto({ ...projetoNovo(), aluno });
    dlgProjeto.close();
  } else if (acao === "relatorio") {
    dlgProjeto.close();
    abrirRelatorio();
  }
}));

function carregarProjeto(p: Projeto) {
  if (rodando) parar("parado");
  projeto = p;
  mundo.config = p.config;
  som.ligado = p.config.som;
  cena.indicadores = p.config.indicadores;
  $("#btIndicadores").classList.toggle("ativo", cena.indicadores);
  mundo.carregarRobo(p.robo);
  montagem.definirRobo(p.robo);
  cena.construirRobo(p.robo);
  editorPista.definirArena(p.arena);
  trocarArena();
  prog.definir(p.programa);
  atualizarSelo();
  salvar();
}

const dlgRel = $<HTMLDialogElement>("#dlgRelatorio");
function abrirRelatorio() {
  $<HTMLInputElement>("#inAluno").value = projeto.aluno;
  $<HTMLTextAreaElement>("#inObs").value = projeto.observacoes;
  dlgRel.showModal();
}
$("#btGerarRel").onclick = () => {
  const nome = $<HTMLInputElement>("#inAluno").value.trim();
  if (!nome) { aviso("Escreva seu nome ou apelido.", "erro"); $("#inAluno").focus(); return; }
  projeto.aluno = nome;
  projeto.observacoes = $<HTMLTextAreaElement>("#inObs").value;
  projeto.programa = prog.sincronizarDoAtual();
  salvar();
  cena.atualizar();
  const html = gerarRelatorio(projeto, montagem.foto(), cena.foto(), prog.modo === "blocos" ? capturarBlocos($("#areaBlocos")) : null);
  baixar(nomeArquivo(projeto, "html"), html, "text/html");
  aviso("Relatório baixado! Abra o arquivo para ver ou salvar em PDF.");
  dlgRel.close();
};

const dlgConfig = $<HTMLDialogElement>("#dlgConfig");
$("#btConfig").onclick = () => {
  dlgConfig.querySelectorAll<HTMLInputElement>('[name="modo"]').forEach((r) => (r.checked = r.value === projeto.config.modo));
  $<HTMLInputElement>("#chkInd").checked = projeto.config.indicadores;
  $<HTMLInputElement>("#chkSom").checked = projeto.config.som;
  dlgConfig.showModal();
};
dlgConfig.querySelectorAll<HTMLInputElement>('[name="modo"]').forEach((r) => (r.onchange = () => {
  projeto.config.modo = r.value as "ideal" | "realidade";
  mundo.config = projeto.config;
  atualizarSelo();
  salvar();
  aviso(r.value === "ideal" ? "Modo ideal: sensores perfeitos." : "Modo realidade: agora tem ruído e imprecisão!");
}));
$<HTMLInputElement>("#chkInd").onchange = (e) => definirIndicadores((e.target as HTMLInputElement).checked);
$<HTMLInputElement>("#chkSom").onchange = (e) => { projeto.config.som = (e.target as HTMLInputElement).checked; som.ligado = projeto.config.som; if (!som.ligado) som.motores(0); salvar(); };
function atualizarSelo() {
  const s = $("#seloModo");
  s.textContent = projeto.config.modo === "ideal" ? "modo ideal" : "modo realidade";
  s.dataset.modo = projeto.config.modo;
}
atualizarSelo();

$("#btOffline").onclick = async () => {
  if (!("serviceWorker" in navigator)) { aviso("Este navegador não permite usar sem internet.", "erro"); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.active?.postMessage("guardar-tudo");
    aviso("Guardando tudo para usar sem internet… pode levar alguns segundos.");
  } catch { aviso("Não deu para guardar agora. Tente de novo com internet.", "erro"); }
};
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data === "guardado") aviso("Pronto! O simulador funciona sem internet neste aparelho.");
});

// ------------------------------------------------------------------ começo
function escaparTexto(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }

addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void rodar(); }
});
addEventListener("pointerdown", () => som.desbloquear(), { once: true });

abrirAba(ehCelular() ? "simular" : "montar");
atualizarLeituras(true);
tela.gabutron("ligar");
void carregarMotor().catch(() => {});

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}); });
}

/** Avança a simulação rápido, sem esperar o relógio (usado nos testes automáticos). */
async function avancar(segundos: number) {
  const n = Math.round(segundos / PASSO);
  for (let i = 0; i < n && (rodando || mundo.caindo > 0); i++) {
    mundo.passo(PASSO);
    if (rodando && vm) { vm.step(PASSO); if (vm && !vm.running) parar("fim"); }
    if (i % 4 === 0) await Promise.resolve();
  }
  cena.atualizar();
  atualizarLeituras(true);
}

// para testes automáticos
(window as any).__sim = { mundo, cena, rodar, parar, get rodando() { return rodando; }, get vm() { return vm; }, prog, projeto: () => projeto, abrirAba, avancar, carregarProjeto, velocidade: (v: number) => (velocidade = v) };
