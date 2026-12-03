# Roda os testes no Chrome sem tela: celular (em pé e deitado) e computador.
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from base import servidor
from playwright.sync_api import sync_playwright

SAIDA = os.path.join(os.path.dirname(__file__), "saida")
os.makedirs(SAIDA, exist_ok=True)
falhas = []

def checar(cond, msg):
    print(("OK   " if cond else "FALHA ") + msg)
    if not cond: falhas.append(msg)

with servidor() as url, sync_playwright() as p:
    nav = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    for nome, vp, toque in [("pc", {"width": 1366, "height": 800}, False), ("celular", {"width": 393, "height": 820}, True), ("deitado", {"width": 860, "height": 393}, True)]:
        ctx = nav.new_context(viewport=vp, has_touch=toque, is_mobile=toque, device_scale_factor=2 if toque else 1)
        pg = ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
        pg.goto(url)
        pg.wait_for_function("window.__sim && window.Pseudo")
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{SAIDA}/{nome}_inicio.png")
        # simulação: roda o seguidor de linha na oval por alguns segundos (tempo acelerado no laço do jogo)
        # programa inicial vazio: abre o exemplo do seguidor de linha pelo diálogo
        checar("quando inicio faca" in pg.evaluate("window.__sim.projeto().programa") and "sensor" not in pg.evaluate("window.__sim.projeto().programa"), f"{nome}: começa sem programa")
        pg.evaluate("window.__sim.abrirAba('programar')")
        pg.select_option("#selExemplo", "seguidor_linha")
        pg.click("#exSim")
        pg.wait_for_timeout(300)
        pg.evaluate("window.__sim.abrirAba('simular')")
        pg.click("[data-rodar] >> visible=true")
        pg.wait_for_timeout(300)
        checar(pg.evaluate("window.__sim.rodando"), f"{nome}: programa rodando")
        pg.wait_for_timeout(6000)
        est = pg.evaluate("(() => { const m = window.__sim.mundo; return {x: m.x, y: m.y, t: m.tempo, caindo: m.caindo, ang: m.ang} })()")
        print("   estado:", json.dumps(est))
        pg.screenshot(path=f"{SAIDA}/{nome}_sim.png")
        checar(est["t"] > 1, f"{nome}: tempo de simulação andou ({est['t']:.1f}s)")
        # deve ter saído do ponto inicial (75,105) e continuar perto da linha da oval
        checar(abs(est["x"] - 75) + abs(est["y"] - 105) > 10, f"{nome}: robô se moveu")
        for aba in ["montar", "programar", "pista"]:
            pg.evaluate(f"window.__sim.abrirAba('{aba}')")
            pg.wait_for_timeout(1500 if aba == "programar" else 400)
            pg.screenshot(path=f"{SAIDA}/{nome}_{aba}.png")
        checar(not erros, f"{nome}: sem erros no console {erros[:3]}")
        ctx.close()
    nav.close()

print("\nTUDO CERTO" if not falhas else f"\n{len(falhas)} FALHA(S)")
sys.exit(1 if falhas else 0)
