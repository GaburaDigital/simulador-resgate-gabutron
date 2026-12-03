// Sons sintetizados na hora com Web Audio (sem arquivos, funciona offline):
// bipe da EV42, notas, batida, queda, resgate e o zumbido dos motores.

export class Som {
  ligado = true;
  private ctx: AudioContext | null = null;
  private motorOsc: OscillatorNode | null = null;
  private motorGanho: GainNode | null = null;

  /** Navegadores só liberam o som depois de um toque do usuário. */
  desbloquear() {
    if (!this.ctx) {
      const C = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext | undefined;
      if (!C) return;
      this.ctx = new C();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private tom(freq: number, dur: number, tipo: OscillatorType = "square", vol = 0.08, ate?: number) {
    if (!this.ligado || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  bipe() { this.tom(880, 0.12); }
  nota(freq: number, dur: number) { this.tom(Math.max(40, Math.min(4000, freq)), Math.max(0.03, Math.min(5, dur)), "square", 0.07); }
  batida() { this.tom(140, 0.18, "sawtooth", 0.09, 60); }
  queda() { this.tom(700, 0.9, "triangle", 0.1, 90); }
  erro() { this.tom(220, 0.25, "square", 0.08, 110); }
  inicio() { this.tom(523, 0.08); setTimeout(() => this.tom(784, 0.12), 90); }
  resgate() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tom(f, 0.12, "triangle", 0.09), i * 90)); }
  clique() { this.tom(1200, 0.03, "square", 0.03); }

  /** Zumbido dos motores: mais rápido = mais agudo. */
  motores(vel: number) {
    if (!this.ctx) return;
    const alvo = this.ligado ? Math.min(1, vel / 1000) : 0;
    if (!this.motorOsc) {
      if (alvo <= 0.01) return;
      const c = this.ctx;
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth";
      f.type = "lowpass"; f.frequency.value = 500;
      g.gain.value = 0;
      o.connect(f).connect(g).connect(c.destination);
      o.start();
      this.motorOsc = o; this.motorGanho = g;
    }
    const t = this.ctx.currentTime;
    this.motorOsc.frequency.setTargetAtTime(70 + alvo * 160, t, 0.05);
    this.motorGanho!.gain.setTargetAtTime(alvo * 0.035, t, 0.05);
  }
}
