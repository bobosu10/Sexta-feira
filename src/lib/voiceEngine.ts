interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionErrorLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechInputSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

class VoiceEngine {
  private recognition: SpeechRecognitionInstanceLike | null = null;

  startListening(callbacks: {
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onEnd: () => void;
    onError: (message: string) => void;
  }): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError("Entrada por microfone não suportada neste runtime WebView.");
      return false;
    }

    this.stopListening();

    try {
      const rec = new Ctor();
      rec.lang = "pt-BR";
      rec.interimResults = true;
      rec.continuous = false;

      let finalTranscript = "";

      rec.onresult = (event) => {
        let interim = "";
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item?.[0]?.transcript ?? "";
          if (item.isFinal) {
            finalTranscript += text;
          } else {
            interim += text;
          }
        }
        const combined = (finalTranscript || interim).trim();
        if (combined) {
          callbacks.onInterim(combined);
        }
        if (finalTranscript.trim()) {
          callbacks.onFinal(finalTranscript.trim());
        }
      };

      rec.onerror = (ev) => {
        const code = ev.error ?? "desconhecido";
        callbacks.onError(
          code === "not-allowed"
            ? "Permissão de microfone negada pelo sistema."
            : `Erro no microfone (${code}).`
        );
      };

      rec.onend = () => {
        this.recognition = null;
        callbacks.onEnd();
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch {
      callbacks.onError("Não foi possível ativar o microfone.");
      return false;
    }
  }

  stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignora se ja parado
      }
      this.recognition = null;
    }
  }

  speak(text: string, muted: boolean): void {
    if (muted || !isSpeechOutputSupported()) return;
    const clean = text.trim();
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = "pt-BR";
      utterance.rate = 1.05;
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith("pt"));
      if (ptVoice) utterance.voice = ptVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Silencioso se sintese indisponivel
    }
  }

  stopSpeaking(): void {
    if (!isSpeechOutputSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignora
    }
  }
}

export const voiceEngine = new VoiceEngine();
