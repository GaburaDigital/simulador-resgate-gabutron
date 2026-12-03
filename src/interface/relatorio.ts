// Relatório do aluno: uma página HTML independente (abre em qualquer navegador e
// pode virar PDF com "Imprimir → Salvar como PDF"). Tem data, hora, nome, montagem,
// programa, configurações e as observações escritas pelo aluno.

import type { Projeto } from "../tipos";
import { INFO_PECA, NOMES_CHASSI, massaRobo, portasRodas } from "../montagem/pecas";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function gerarRelatorio(p: Projeto, fotoMontagem: string, fotoArena: string, blocosSvg: string | null): string {
  const agora = new Date();
  const data = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const r = p.robo;
  const rodas = portasRodas(r);
  const linhasPecas = [
    ...rodas.map((x) => `<tr><td>${x}</td><td>Motor grande (roda)</td><td>—</td><td>—</td></tr>`),
    ...r.pecas.map((pc) => `<tr><td>${esc(pc.porta || "—")}</td><td>${esc(INFO_PECA[pc.tipo].nome)}${pc.tipo === "barra" ? ` (${pc.n ?? 5} sensores)` : ""}</td><td>${pc.x.toFixed(1).replace(".", ",")} cm à frente, ${Math.abs(pc.y).toFixed(1).replace(".", ",")} cm ${pc.y < 0 ? "à esquerda" : pc.y > 0 ? "à direita" : "no centro"}</td><td>${esc(pc.dir === "baixo" ? "para o chão" : pc.dir)}</td></tr>`),
  ].join("");
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Relatório · ${esc(p.aluno || "aluno")} · ${esc(data)}</title>
<style>
  body{font-family:"Nunito",system-ui,sans-serif;color:#1d1433;background:#f6f3fa;margin:0;line-height:1.5}
  main{max-width:860px;margin:0 auto;padding:24px;background:#fff}
  h1{font-family:"Baloo 2",system-ui,sans-serif;font-weight:800;margin:0;color:#0c1a24;font-size:28px}
  h2{font-family:"Baloo 2",system-ui,sans-serif;color:#2f8a2a;border-bottom:2px solid #8fd651;padding-bottom:2px;margin-top:28px;font-size:20px}
  .cab{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;border-bottom:4px solid #0c1a24;padding-bottom:12px}
  .meta{display:grid;grid-template-columns:auto auto;gap:2px 12px;font-size:15px}
  .meta b{color:#0f7f7a}
  table{border-collapse:collapse;width:100%;font-size:14px}
  td,th{border:1px solid #d8d2e6;padding:4px 8px;text-align:left}
  th{background:#efeaf8}
  .fotos{display:grid;grid-template-columns:1fr 1.4fr;gap:12px}
  .fotos img{width:100%;border-radius:10px;border:1px solid #d8d2e6;background:#0c1a24}
  pre{background:#0c1a24;color:#e6f2f2;padding:14px;border-radius:10px;white-space:pre-wrap;font-size:13px;line-height:1.45}
  .obs{white-space:pre-wrap;background:#f6f3fa;border-left:4px solid #4fd6d0;padding:10px 14px;border-radius:6px;min-height:40px}
  .selo{display:inline-block;padding:2px 10px;border-radius:99px;font-weight:700;font-size:13px}
  .ideal{background:#e3f6d3;color:#2f6a12}.realidade{background:#ffe3df;color:#a2321f}
  .blocos{overflow:auto;border:1px solid #d8d2e6;border-radius:10px;padding:8px;background:#161925}
  .blocos svg{max-width:100%;height:auto}
  footer{margin-top:30px;font-size:12px;color:#6b6480}
  button{font:inherit;padding:8px 16px;border-radius:99px;border:0;background:#2f8a2a;color:#fff;font-weight:700;cursor:pointer}
  @media print{button{display:none}body{background:#fff}main{padding:0}}
  @media(max-width:600px){.fotos{grid-template-columns:1fr}}
</style></head><body><main>
<div class="cab">
  <div><h1>Relatório do robô</h1><div>Simulador Robô de Resgate · GabuTRON · placa EV42</div></div>
  <button onclick="print()">Imprimir / salvar PDF</button>
</div>
<div class="meta" style="margin-top:12px">
  <b>Aluno(a):</b><span>${esc(p.aluno || "(sem nome)")}</span>
  <b>Data:</b><span>${esc(data)}</span>
  <b>Hora:</b><span>${esc(hora)}</span>
  <b>Pista:</b><span>${esc(p.arena.nome)}</span>
  <b>Simulação:</b><span><span class="selo ${p.config.modo}">${p.config.modo === "ideal" ? "Modo ideal (sensores perfeitos)" : "Modo realidade (ruído e imprecisão)"}</span></span>
</div>

<h2>Montagem</h2>
<p><b>${esc(r.nome)}</b> · chassi ${esc(NOMES_CHASSI[r.chassi])} · distância entre rodas ${r.largura.toFixed(1).replace(".", ",")} cm · comprimento ${r.comprimento.toFixed(1).replace(".", ",")} cm · roda ${r.roda.toFixed(1).replace(".", ",")} cm · massa ${(massaRobo(r) / 1000).toFixed(2).replace(".", ",")} kg</p>
<div class="fotos">
  ${fotoMontagem ? `<img src="${fotoMontagem}" alt="Robô visto de cima">` : ""}
  ${fotoArena ? `<img src="${fotoArena}" alt="Robô na arena">` : ""}
</div>
<table style="margin-top:12px"><tr><th>Porta</th><th>Peça</th><th>Posição</th><th>Direção</th></tr>${linhasPecas}</table>

<h2>Programa (PSEUDO)</h2>
${blocosSvg ? `<div class="blocos">${blocosSvg}</div>` : ""}
<pre>${esc(p.programa)}</pre>

<h2>Observações do aluno</h2>
<div class="obs">${esc(p.observacoes || "(sem observações)")}</div>

<footer>Gerado em ${esc(data)} às ${esc(hora)} pelo Simulador Robô de Resgate · GabuTRON (Gabura Digital). Linguagem PSEUDO.</footer>
</main></body></html>`;
}

/** Copia o desenho dos blocos (SVG do Blockly) com as cores, para o relatório. */
export function capturarBlocos(area: HTMLElement): string | null {
  const svg = area.querySelector("svg.blocklySvg") as SVGSVGElement | null;
  const canvas = svg?.querySelector(".blocklyBlockCanvas") as SVGGElement | null;
  if (!svg || !canvas || !canvas.childElementCount) return null;
  try {
    const bb = canvas.getBBox();
    const copia = canvas.cloneNode(true) as SVGGElement;
    copia.removeAttribute("transform");
    const estilos = [...document.querySelectorAll("style")].map((s) => s.textContent ?? "").filter((t) => t.includes("blockly")).join("\n");
    return `<svg xmlns="http://www.w3.org/2000/svg" class="blocklySvg" viewBox="${bb.x - 10} ${bb.y - 10} ${bb.width + 20} ${bb.height + 20}" width="${Math.round(bb.width + 20)}"><style>${estilos}</style>${copia.outerHTML}</svg>`;
  } catch {
    return null;
  }
}
