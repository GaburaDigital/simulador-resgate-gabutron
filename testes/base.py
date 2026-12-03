# Base dos testes: liga o "vite preview" e desliga sempre no fim (mesmo se o teste falhar).
import subprocess, time, urllib.request, os, signal
from contextlib import contextmanager

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTA = 4180
URL = f"http://localhost:{PORTA}/simulador-resgate-gabutron/"

@contextmanager
def servidor():
    p = subprocess.Popen(["npx", "vite", "preview", "--port", str(PORTA), "--strictPort"], cwd=RAIZ,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    try:
        for _ in range(80):
            try:
                urllib.request.urlopen(URL); break
            except Exception:
                time.sleep(0.25)
        yield URL
    finally:
        os.killpg(p.pid, signal.SIGTERM)
