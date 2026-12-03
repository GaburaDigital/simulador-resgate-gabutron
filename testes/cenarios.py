# Cenários: cada pista com um programa e um robô, avançando o tempo rápido.
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from base import servidor
from playwright.sync_api import sync_playwright

SAIDA = os.path.join(os.path.dirname(__file__), "saida")
os.makedirs(SAIDA, exist_ok=True)

JS_RODAR = """
async ({pista, exemplo, pecas, segundos, chassi}) => {
  const S = window.__sim;
  S.velocidade(0);
  const P = S.projeto();
  const { PISTAS } = window.__mods || {};
  const novo = JSON.parse(JSON.stringify(P));
  if (pecas) novo.robo.pecas = pecas;
  if (chassi) novo.robo.chassi = chassi;
  novo.programa = exemplo;
  novo.arena = window.__pistas[pista]();
  S.carregarProjeto(novo);
  const m = S.mundo;
  let quedas = 0, batidas = 0, resgates = [];
  const ev = m.eventos;
  m.eventos = { batida: () => { batidas++; ev.batida?.(); }, queda: () => { quedas++; ev.queda?.(); }, resgate: (c, a) => { resgates.push(c + ">" + a); ev.resgate?.(c, a); } };
  let zmax = 0, xs = [], ys = [];
  await S.rodar();
  for (let t = 0; t < segundos; t += 0.5) {
    await S.avancar(0.5);
    zmax = Math.max(zmax, m.z); xs.push(m.x); ys.push(m.y);
    if (!S.rodando) break;
  }
  const r = { x: m.x, y: m.y, z: m.z, zmax, quedas, batidas, resgates, rodando: S.rodando, tempo: m.tempo,
    xmin: Math.min(...xs), xmax: Math.max(...xs), ymin: Math.min(...ys), ymax: Math.max(...ys),
    erro: document.querySelector('.sim-erro')?.hidden ? null : document.querySelector('.sim-erro-texto')?.textContent,
    segurando: m.bolas.filter(b => b.presa).length, tela: document.querySelector('#ev42tela').textContent };
  S.parar('parado');
  return r;
}
"""

falhas = []
def checar(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: falhas.append(msg)

with servidor() as url, sync_playwright() as p:
    nav = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = nav.new_page(viewport={"width": 1280, "height": 800})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(url)
    pg.wait_for_function("window.__sim && window.Pseudo")
    # expõe pistas e exemplos para o teste
    pg.add_script_tag(type="module", content="""
      const m1 = await import('/simulador-resgate-gabutron/src/pista/pistas_prontas.ts').catch(() => null);
    """)
    ex = pg.evaluate("""() => { const sel = document.querySelector('#selExemplo'); return [...sel.options].map(o => o.value).filter(Boolean); }""")
    print("exemplos:", ex)
    pecas_base = [
      {"id": "c1", "tipo": "cor", "porta": "1", "x": 8, "y": -2.2, "dir": "baixo"},
      {"id": "c2", "tipo": "cor", "porta": "2", "x": 8, "y": 2.2, "dir": "baixo"},
      {"id": "u", "tipo": "ultrassom", "porta": "4", "x": 9.5, "y": 0, "dir": "frente"},
    ]
    pg.evaluate("""() => {
      window.__pistas = {};
      for (const o of document.querySelectorAll('#selPista option')) {
        const id = o.value;
        window.__pistas[id] = () => { const sel = document.querySelector('#selPista'); sel.value = id; sel.dispatchEvent(new Event('change')); return window.__sim.projeto().arena; };
      }
      window.__ex = {};
    }""")
    codigos = pg.evaluate("""async () => { const r = await fetch('/simulador-resgate-gabutron/src/programacao/exemplos.ts'); return null; }""")
    def exemplo(id):
        return pg.evaluate("""(id) => new Promise(ok => {
          const sel = document.querySelector('#selExemplo');
          sel.value = id; sel.dispatchEvent(new Event('change'));
          setTimeout(() => { document.querySelector('#exSim').click(); setTimeout(() => ok(window.__sim.projeto().programa), 50); }, 50); })""", id)
    # checa sintaxe de todos os exemplos
    for e in ex:
        cod = exemplo(e)
        diag = pg.evaluate("(c) => window.Pseudo.check(c, {extensions: []}).filter(d => d.code !== 'PS-E002').map(d => d.text)", cod)
        checar(not diag, f"exemplo {e} sem erro de sintaxe {diag[:1]}")

    def cenario(nome, pista, ex_id, pecas, seg, chassi=None):
        cod = exemplo(ex_id)
        r = pg.evaluate(JS_RODAR, {"pista": pista, "exemplo": cod, "pecas": pecas, "segundos": seg, "chassi": chassi})
        print(f"   [{nome}] " + json.dumps({k: (round(v, 1) if isinstance(v, float) else v) for k, v in r.items() if k != 'tela'}))
        pg.evaluate("window.__sim.cena.definirModo('livre')")
        pg.wait_for_timeout(150)
        pg.screenshot(path=f"{SAIDA}/cen_{nome}.png")
        return r

    linha = [
      {"id": "l1", "tipo": "linha", "porta": "1", "x": 8, "y": -2.2, "dir": "baixo"},
      {"id": "l2", "tipo": "linha", "porta": "2", "x": 8, "y": 2.2, "dir": "baixo"},
      {"id": "u", "tipo": "ultrassom", "porta": "4", "x": 9.5, "y": 0, "dir": "frente"},
    ]
    r = cenario("linha_oval", "oval", "seguidor_linha", linha, 40)
    checar(r["quedas"] == 0 and r["xmax"] - r["xmin"] > 80 and r["ymax"] - r["ymin"] > 50, "sensor seguidor de linha: deu a volta na oval")
    r = cenario("linha_curvas", "curvas", "seguidor_linha", linha, 40)
    checar(r["quedas"] == 0, "sensor seguidor de linha: curvas sem queda")
    r = cenario("oval", "oval", "seguidor2", pecas_base, 40)
    checar(r["quedas"] == 0 and r["xmax"] - r["xmin"] > 80 and r["ymax"] - r["ymin"] > 50, "oval: deu a volta sem cair")
    r = cenario("curvas", "curvas", "seguidor2", pecas_base, 40)
    checar(r["quedas"] == 0, "curvas: sem queda")
    r = cenario("noventa", "noventa", "seguidor2", pecas_base, 40)
    checar(r["quedas"] == 0, "90°: sem queda")
    r = cenario("rampa", "rampa", "seguidor2", pecas_base, 30)
    checar(r["zmax"] > 9, f"rampa: subiu (zmax {r['zmax']:.1f})")
    checar(r["xmax"] > 200, f"rampa: passou da gangorra (xmax {r['xmax']:.0f})")
    r = cenario("obstaculo", "obstaculo", "desvio", linha, 40)
    checar(r["quedas"] == 0 and not r["erro"] and r["xmax"] - r["xmin"] > 90, f"obstáculo: desvio sem cair/erro ({r['erro']})")
    r = cenario("quadrado", "livre", "quadrado", pecas_base, 20)
    checar(not r["rodando"] and abs(r["x"] - 30) < 3 and abs(r["y"] - 75) < 3, "quadrado: voltou ao início")
    cor = [{"id": "c1", "tipo": "cor", "porta": "1", "x": 8, "y": 0, "dir": "baixo"}]
    r = cenario("cores", "cores", "cores", cor, 30)
    checar(not r["rodando"] and abs(r["x"] - 45) < 14 and abs(r["y"] - 25) < 12, f"cores: parou no vermelho ({r['x']:.0f},{r['y']:.0f})")
    barra = [{"id": "b", "tipo": "barra", "porta": "1", "x": 8, "y": 0, "dir": "baixo", "n": 8}]
    r = cenario("barra", "oval", "barra", barra, 30)
    checar(r["quedas"] == 0 and r["xmax"] - r["xmin"] > 80, "barra: seguidor proporcional deu a volta")
    garra = [{"id": "u", "tipo": "ultrassom", "porta": "4", "x": 6, "y": 0, "dir": "frente"}, {"id": "g", "tipo": "garra", "porta": "C", "x": 8, "y": 0, "dir": "frente"}]
    r = cenario("garra", "garra", "resgate", garra, 25)
    checar(r["segurando"] == 1, "garra: pegou uma bola")
    # erro amigável: sensor que não existe
    r = pg.evaluate(JS_RODAR, {"pista": "oval", "exemplo": "--!idioma pt\nquando inicio faca\n    escreva(sensor.distancia(7))\nfim\n", "pecas": pecas_base, "segundos": 2, "chassi": None})
    print("   erro:", r["erro"])
    checar(r["erro"] and "porta 7" in r["erro"], "erro amigável para porta vazia")
    checar(not erros, f"sem erros de página {erros[:2]}")
    nav.close()

print("\nTUDO CERTO" if not falhas else f"\n{len(falhas)} FALHA(S): " + "; ".join(falhas))
