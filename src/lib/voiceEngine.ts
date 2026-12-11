import {
  isTauriRuntime,
  onVoiceInterim,
  startNativeVoiceRecognition,
  stopNativeVoiceRecognition,
} from "./tauriBridge";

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
  return isTauriRuntime() || getSpeechRecognitionCtor() !== null;
}

export function isSpeechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

class VoiceEngine {
  private recognition: SpeechRecognitionInstanceLike | null = null;
  private nativeSessionId = 0;
  private unlistenInterim: (() => void) | null = null;

  startListening(callbacks: {
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onEnd: () => void;
    onError: (message: string) => void;
  }): boolean {
    this.stopListening();

    // No app desktop Tauri (Windows), usa reconhecimento nativo WinRT (pt-BR),
    // evitando o erro "network" da Web Speech API no WebView2.
    if (isTauriRuntime()) {
      const sessionId = ++this.nativeSessionId;
      void (async () => {
        try {
          const unlisten = await onVoiceInterim((partial) => {
            if (this.nativeSessionId === sessionId) {
              callbacks.onInterim(partial);
            }
          });
          if (this.nativeSessionId !== sessionId) {
            unlisten?.();
            return;
          }
          this.unlistenInterim = unlisten;

          const transcript = await startNativeVoiceRecognition();
          if (this.nativeSessionId !== sessionId) return;

          const clean = transcript.trim();
          if (clean) {
            callbacks.onFinal(clean);
          } else {
            callbacks.onEnd();
          }
        } catch (err) {
          if (this.nativeSessionId !== sessionId) return;
          const msg =
            err instanceof Error ? err.message : typeof err === "string" ? err : "Não foi possível ativar o microfone.";
          callbacks.onError(msg);
        } finally {
          if (this.nativeSessionId === sessionId) {
            this.unlistenInterim?.();
            this.unlistenInterim = null;
          }
        }
      })();
      return true;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError("Entrada por microfone não suportada neste navegador.");
      return false;
    }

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
            : code === "network"
              ? "Serviço de voz do navegador indisponível. Use o app desktop no Windows."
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
    this.nativeSessionId += 1;
    if (this.unlistenInterim) {
      this.unlistenInterim();
      this.unlistenInterim = null;
    }
    if (isTauriRuntime()) {
      void stopNativeVoiceRecognition();
    }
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
