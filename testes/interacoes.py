# Interações com toque/clique: montar, pista, blocos <-> texto, modo realidade e relatório.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from base import servidor
from playwright.sync_api import sync_playwright

SAIDA = os.path.join(os.path.dirname(__file__), "saida")
falhas = []
def checar(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: falhas.append(msg)

with servidor() as url, sync_playwright() as p:
    nav = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = nav.new_context(viewport={"width": 393, "height": 820}, has_touch=True, is_mobile=True, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(url)
    pg.wait_for_function("window.__sim && window.Pseudo")
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("window.__sim && window.Pseudo")

    # --- montar: escolhe a barra de refletância e toca no robô
    pg.tap(".abas [data-aba=montar]")
    n0 = pg.evaluate("window.__sim.projeto().robo.pecas.length")
    pg.tap('.peca-btn[data-t="barra"]')
    box = pg.locator(".cv-robo").bounding_box()
    pg.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.25)
    n1 = pg.evaluate("window.__sim.projeto().robo.pecas.length")
    checar(n1 == n0 + 1, f"montar: peça colocada ({n0} -> {n1})")
    porta = pg.evaluate("window.__sim.projeto().robo.pecas.at(-1).porta")
    checar(porta == "3", f"montar: barra ganhou a porta livre 3 ({porta})")
    pg.select_option('[data-p="n"]', "8")
    checar(pg.evaluate("window.__sim.projeto().robo.pecas.at(-1).n") == 8, "montar: barra com 8 sensores")
    pg.select_option('[data-c="chassi"]', "esteira")
    checar(pg.evaluate("window.__sim.mundo.robo.chassi") == "esteira", "montar: chassi trocado no mundo")
    pg.screenshot(path=f"{SAIDA}/int_montar.png")
    pg.select_option('[data-c="chassi"]', "dif2")

    # --- pista: coloca um ladrilho de obstáculo no meio da oval
    pg.tap(".abas [data-aba=pista]")
    pg.tap('.lad-btn[title="Obstáculo"]')
    cv = pg.locator(".cv-pista").bounding_box()
    pg.touchscreen.tap(cv["x"] + cv["width"] * 0.5, cv["y"] + cv["height"] * 0.5)
    t = pg.evaluate("window.__sim.projeto().arena.ladrilhos.map(l => l && l.t).join('')")
    checar("O" in t, "pista: ladrilho de obstáculo colocado")
    checar(pg.evaluate("window.__sim.mundo.solidos.length") >= 1, "pista: obstáculo virou sólido no mundo")
    pg.tap('[data-f="desenhar"]')
    pg.mouse.move(cv["x"] + 40, cv["y"] + cv["height"] * 0.3)
    pg.mouse.down(); pg.mouse.move(cv["x"] + 120, cv["y"] + cv["height"] * 0.35, steps=8); pg.mouse.up()
    checar(pg.evaluate("window.__sim.projeto().arena.tracos.length") == 1, "pista: traço desenhado")
    pg.screenshot(path=f"{SAIDA}/int_pista.png")

    # --- programar: blocos -> texto -> blocos
    pg.tap(".abas [data-aba=programar]")
    pg.wait_for_selector(".blocklySvg", timeout=15000)
    pg.tap('[data-modo="texto"]')
    pg.wait_for_selector(".cm-editor", timeout=15000)
    checar(pg.evaluate("document.querySelector('.cm-content').innerText.includes('sensor.luz(1)')"), "texto: código aparece no editor")
    pg.screenshot(path=f"{SAIDA}/int_texto.png")
    pg.tap('[data-modo="blocos"]')
    pg.wait_for_timeout(500)
    checar(not pg.locator("#areaBlocos").is_hidden(), "blocos: voltou para blocos")
    pg.tap("#btAjuda")
    pg.wait_for_timeout(200)
    checar(pg.locator("#ajuda .fn").count() > 30, "ajuda: lista de funções")
    pg.screenshot(path=f"{SAIDA}/int_ajuda.png")
    pg.tap("#btAjuda")

    # --- modo realidade + rodar
    pg.tap("#btConfig")
    pg.tap('input[name="modo"][value="realidade"]')
    pg.tap("#dlgConfig form button")
    checar(pg.evaluate("window.__sim.mundo.config.modo") == "realidade", "config: modo realidade")
    pg.tap(".prog-barra [data-rodar]")
    pg.wait_for_timeout(2500)
    checar(pg.evaluate("window.__sim.rodando"), "rodar: programa rodando a partir de Programar")
    checar(pg.evaluate("document.querySelector('.app').dataset.aba") == "simular", "rodar: celular foi para Simular")
    pg.screenshot(path=f"{SAIDA}/int_rodando_realidade.png")
    pg.tap(".sim-controles [data-rodar]")

    # --- relatório
    pg.tap("#btProjeto")
    pg.tap('[data-acao="relatorio"]')
    pg.fill("#inAluno", "Ana Teste")
    pg.fill("#inObs", "O robô seguiu a linha.")
    with pg.expect_download() as d:
        pg.tap("#btGerarRel")
    caminho = f"{SAIDA}/relatorio.html"
    d.value.save_as(caminho)
    html = open(caminho, encoding="utf-8").read()
    checar("Ana Teste" in html and "Modo realidade" in html and "sensor.luz" in html, "relatório: nome, modo e programa")
    # projeto baixado e reaberto
    pg.tap("#btProjeto")
    with pg.expect_download() as d2:
        pg.tap('[data-acao="salvar"]')
    d2.value.save_as(f"{SAIDA}/projeto.json")
    checar('"app": "simulador-gabutron"' in open(f"{SAIDA}/projeto.json").read(), "projeto: arquivo baixado")
    checar(not erros, f"sem erros {erros[:3]}")
    ctx.close(); nav.close()

print("\nTUDO CERTO" if not falhas else f"\n{len(falhas)} FALHA(S): " + "; ".join(falhas))
