import kiChargeAudioUrl from "../../assets/efeitos-sonoros/estados/ki-charge.mp3";

type SoundCue = "open" | "close" | "tick" | "send" | "success" | "alert" | "pet" | "equip" | "ki";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private activeKiAudio: HTMLAudioElement | null = null;
  private kiStopTimer: number | null = null;
  private kiFadeTimer: number | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType = "sine",
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.014, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private stopKiAudio() {
    if (this.kiStopTimer) {
      window.clearTimeout(this.kiStopTimer);
      this.kiStopTimer = null;
    }
    if (this.kiFadeTimer) {
      window.clearInterval(this.kiFadeTimer);
      this.kiFadeTimer = null;
    }
    if (this.activeKiAudio) {
      try {
        this.activeKiAudio.pause();
        this.activeKiAudio.currentTime = 0;
      } catch {
        // Ignora caso o elemento de audio ja esteja inativo
      }
      this.activeKiAudio = null;
    }
  }

  private playKiAudioFile() {
    if (typeof window === "undefined" || typeof Audio === "undefined") {
      this.playTone(130, 390, 0.42, 0.034, "sawtooth", 0);
      this.playTone(220, 680, 0.46, 0.028, "triangle", 0.08);
      return;
    }

    this.stopKiAudio();

    try {
      const audio = new Audio(kiChargeAudioUrl);
      const peakVolume = 0.55;
      audio.volume = peakVolume;
      audio.currentTime = 0;
      this.activeKiAudio = audio;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        void playPromise.catch(() => {
          // Fallback suave caso autoplay/audio falhe no ambiente
          this.playTone(130, 390, 0.42, 0.034, "sawtooth", 0);
        });
      }

      // Fade-out suave acompanhando a duração da aura de Ki (~2,85s)
      this.kiStopTimer = window.setTimeout(() => {
        const startVol = audio.volume;
        const steps = 10;
        let step = 0;
        this.kiFadeTimer = window.setInterval(() => {
          step += 1;
          audio.volume = Math.max(0, startVol * (1 - step / steps));
          if (step >= steps) {
            this.stopKiAudio();
          }
        }, 45);
      }, 2400);
    } catch {
      this.playTone(130, 390, 0.42, 0.034, "sawtooth", 0);
    }
  }

  public play(cue: SoundCue, muted: boolean) {
    if (muted) return;

    switch (cue) {
      case "open":
        this.playTone(420, 680, 0.11, 0.045, "sine", 0);
        this.playTone(680, 920, 0.09, 0.025, "triangle", 0.045);
        break;
      case "close":
        this.playTone(540, 310, 0.095, 0.038, "sine", 0);
        break;
      case "tick":
        this.playTone(760, 880, 0.055, 0.026, "sine", 0);
        break;
      case "send":
        this.playTone(520, 780, 0.08, 0.035, "triangle", 0);
        break;
      case "success":
        this.playTone(587.33, 587.33, 0.1, 0.038, "sine", 0);
        this.playTone(880, 920, 0.16, 0.04, "sine", 0.085);
        break;
      case "alert":
        this.playTone(659.25, 659.25, 0.09, 0.035, "sine", 0);
        this.playTone(783.99, 783.99, 0.12, 0.038, "sine", 0.11);
        break;
      case "pet":
        this.playTone(523.25, 659.25, 0.09, 0.03, "sine", 0);
        this.playTone(659.25, 880, 0.12, 0.028, "triangle", 0.065);
        this.playTone(987.77, 1046.5, 0.11, 0.02, "sine", 0.13);
        break;
      case "equip":
        this.playTone(587.33, 880, 0.085, 0.028, "triangle", 0);
        this.playTone(880, 1174.66, 0.11, 0.022, "sine", 0.055);
        break;
      case "ki":
        this.playKiAudioFile();
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
