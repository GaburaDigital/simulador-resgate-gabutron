// Ícones em SVG desenhados à mão (grade de 24 px, traço de 2 px, pontas arredondadas),
// no padrão da linha Gaburaverso. Nada de emoji: emoji muda de aparelho para aparelho.

const P: Record<string, string> = {
  // interface
  montar: '<path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  programar: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z"/>',
  pista: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>',
  simular: '<path d="M7 5l12 7-12 7z"/>',
  rodar: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>',
  parar: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  projeto: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  cima: '<rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M12 3v7M8.5 7l3.5 3.5L15.5 7"/>',
  livre: '<ellipse cx="12" cy="12" rx="9" ry="4"/><path d="M12 8v8"/><path d="M18 6.5l2.5 1.5L19 10.5"/>',
  seguir: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>',
  olho: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  reiniciar: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/>',
  girar: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v4h-4"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  relatorio: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  abrir: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2"/><path d="M3 9l2 10h14l2-8H6"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  centro: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  offline: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8"/><path d="M12 11v8M9 16l3 3 3-3"/>',
  seta_cima: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  seta_baixo: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  seta_esq: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  seta_dir: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  lixeira: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  girar_esq: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/>',
  girar_dir: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v4h-4"/>',
  funcoes: '<path d="M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/>',

  // peças
  cor: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  linha: '<rect x="4" y="7" width="16" height="10" rx="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><path d="M12 20v2"/>',
  ir: '<circle cx="12" cy="12" r="7"/><path d="M12 5a7 7 0 0 1 0 14z" fill="currentColor"/>',
  barra: '<rect x="3" y="8" width="18" height="8" rx="2"/><circle cx="7" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="17" cy="12" r="1.2" fill="currentColor"/>',
  ultrassom: '<rect x="2" y="7" width="20" height="10" rx="3"/><circle cx="7.5" cy="12" r="3"/><circle cx="16.5" cy="12" r="3"/>',
  ir_dist: '<rect x="3" y="8" width="7" height="8" rx="2"/><path d="M13 12h8M18 9l3 3-3 3"/>',
  obstaculo: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  toque: '<rect x="5" y="12" width="14" height="8" rx="2"/><path d="M9 12V8h6v4M12 8V4"/>',
  giro: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8l5 3"/>',
  bussola: '<circle cx="12" cy="12" r="8"/><path d="M15 9l-2 4-4 2 2-4z" fill="currentColor"/>',
  motor: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 12h5"/><circle cx="9.5" cy="12" r="2.5"/>',
  motor_medio: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  servo: '<rect x="4" y="10" width="12" height="10" rx="2"/><circle cx="10" cy="10" r="2"/><path d="M10 10l9-6"/>',
  garra: '<path d="M12 3v6M12 9c-5 0-7 4-7 8l3 3M12 9c5 0 7 4 7 8l-3 3"/>',
  braco_garra: '<path d="M4 20h6l4-9M14 11l4-6M18 5l3 3M18 5l-1-3"/>',
  cacamba: '<path d="M3 8h18l-3 11H6z"/><path d="M8 8V5h8v3"/>',
  led: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>',
  buzina: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  alca: '<path d="M5 18V12a7 7 0 0 1 14 0v6"/><path d="M3 18h4M17 18h4"/>',
  botao: '<path d="M12 4v8"/><path d="M7.5 7a7 7 0 1 0 9 0"/>',
  roda: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v5.5M12 14.5V20M4 12h5.5M14.5 12H20"/>',
};

export function icone(nome: string, classe = "ic"): string {
  return `<svg class="${classe}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nome] ?? P.novo}</svg>`;
}

/** Troca todo elemento com data-ic="nome" pelo ícone SVG (usado no index.html). */
export function aplicarIcones(raiz: ParentNode = document) {
  raiz.querySelectorAll<HTMLElement>("[data-ic]").forEach((el) => {
    el.insertAdjacentHTML("afterbegin", icone(el.dataset.ic!));
    el.removeAttribute("data-ic");
  });
}
