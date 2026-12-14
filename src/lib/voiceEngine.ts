import type { AiConfig } from "./ai/aiConfig";

export interface VoiceListenCallbacks {
  aiConfig?: AiConfig;
  onStatus: (message: string) => void;
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export function isSpeechInputSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

export function isSpeechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Converte PCM Float32 mono (16kHz) em WAV 16-bit padrão para envio limpo a APIs de áudio.
 */
export function encodeMonoWav16k(samples: Float32Array, sampleRate = 16000): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function decodeBlobTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const channel = decoded.getChannelData(0);
    // Copia para Float32Array transferível independente do AudioBuffer
    return new Float32Array(channel);
  } finally {
    void ctx.close();
  }
}

export async function transcribeWithCloudAi(
  samples: Float32Array,
  aiConfig: AiConfig
): Promise<string | null> {
  if (aiConfig.assistantMode !== "cloud-ai") return null;
  const apiKey = aiConfig.apiKey.trim();
  if (!apiKey) return null;

  const wavBytes = encodeMonoWav16k(samples, 16000);

  if (aiConfig.provider === "gemini") {
    const model = aiConfig.model.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Transcreva exatamente o que foi falado neste áudio em português do Brasil. Retorne apenas a transcrição limpa, sem comentários ou aspas. Se houver apenas silêncio, retorne vazio.",
              },
              {
                inlineData: {
                  mimeType: "audio/wav",
                  data: uint8ToBase64(wavBytes),
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join(" ")
        .trim() ?? "";
    return text;
  }

  if (aiConfig.provider === "openai" || aiConfig.provider === "custom") {
    const base =
      aiConfig.provider === "openai"
        ? "https://api.openai.com/v1"
        : aiConfig.customBaseUrl.trim().replace(/\/+$/, "");
    if (!base) return null;

    const form = new FormData();
    const copy = new Uint8Array(wavBytes.byteLength);
    copy.set(wavBytes);
    form.append("file", new Blob([copy.buffer], { type: "audio/wav" }), "audio.wav");
    form.append("model", aiConfig.provider === "openai" ? "whisper-1" : "whisper-large-v3-turbo");
    form.append("language", "pt");

    const res = await fetch(`${base}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  }

  return null;
}

class VoiceEngine {
  private worker: Worker | null = null;
  private workerRequestId = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private vadContext: AudioContext | null = null;
  private vadIntervalId: number | null = null;
  private activeSessionId = 0;
  private activeCallbacks: VoiceListenCallbacks | null = null;
  private isCapturing = false;
  private cancelCurrent = false;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("./voiceWorker.ts", import.meta.url), {
        type: "module",
      });
    }
    return this.worker;
  }

  private transcribeLocally(
    samples: Float32Array,
    onStatus: (msg: string) => void
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const worker = this.ensureWorker();
      const reqId = ++this.workerRequestId;

      const handleMessage = (
        ev: MessageEvent<{
          type: string;
          id?: number;
          text?: string;
          message?: string;
          progress?: number;
          status?: string;
        }>
      ) => {
        const data = ev.data;
        if (data.type === "progress" && typeof data.progress === "number") {
          onStatus(`Preparando motor de voz local (${data.progress}%)...`);
          return;
        }
        if (data.type === "status" && data.id === reqId && data.status) {
          onStatus(data.status);
          return;
        }
        if (data.id !== reqId) return;

        worker.removeEventListener("message", handleMessage);
        worker.removeEventListener("error", handleError);

        if (data.type === "result") {
          resolve(data.text ?? "");
        } else if (data.type === "error") {
          reject(new Error(data.message ?? "Erro ao transcrever voz localmente."));
        }
      };

      const handleError = (err: ErrorEvent) => {
        worker.removeEventListener("message", handleMessage);
        worker.removeEventListener("error", handleError);
        reject(new Error(err.message || "Falha no worker de reconhecimento de voz."));
      };

      worker.addEventListener("message", handleMessage);
      worker.addEventListener("error", handleError);
      worker.postMessage({ type: "transcribe", id: reqId, audio: samples }, [samples.buffer]);
    });
  }

  private releaseCaptureResources(): void {
    if (this.vadIntervalId !== null) {
      window.clearInterval(this.vadIntervalId);
      this.vadIntervalId = null;
    }
    if (this.vadContext) {
      void this.vadContext.close();
      this.vadContext = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
    this.isCapturing = false;
  }

  /**
   * Inicia gravação nativa pelo microfone dentro da própria Sexta-Feira,
   * com detecção automática de silêncio e transcrição híbrida (Cloud IA ou Whisper local offline).
   */
  startListening(callbacks: VoiceListenCallbacks): boolean {
    if (!isSpeechInputSupported()) {
      callbacks.onError("Microfone indisponível neste dispositivo.");
      return false;
    }

    this.stopListening(true);
    const sessionId = ++this.activeSessionId;
    this.activeCallbacks = callbacks;
    this.cancelCurrent = false;

    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (this.activeSessionId !== sessionId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        this.mediaStream = stream;
        this.isCapturing = true;

        const chunks: Blob[] = [];
        const preferredMime =
          typeof MediaRecorder !== "undefined" &&
          typeof MediaRecorder.isTypeSupported === "function" &&
          MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : undefined;

        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        this.mediaRecorder = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunks.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const wasCanceled = this.cancelCurrent || this.activeSessionId !== sessionId;
          this.releaseCaptureResources();
          if (wasCanceled) {
            callbacks.onEnd();
            return;
          }

          void (async () => {
            try {
              const audioBlob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
              if (audioBlob.size < 600) {
                callbacks.onEnd();
                return;
              }

              callbacks.onStatus("Transcrevendo sua voz...");
              const samples = await decodeBlobTo16kMono(audioBlob);
              if (this.activeSessionId !== sessionId) return;

              // Verifica energia média para evitar transcrever silêncio absoluto
              let sumSq = 0;
              for (let i = 0; i < samples.length; i++) {
                sumSq += samples[i] * samples[i];
              }
              const avgRms = Math.sqrt(sumSq / Math.max(1, samples.length));
              if (avgRms < 0.0025) {
                callbacks.onEnd();
                return;
              }

              let text: string | null = null;
              if (callbacks.aiConfig) {
                try {
                  text = await transcribeWithCloudAi(samples, callbacks.aiConfig);
                } catch {
                  text = null;
                }
              }

              if (text === null) {
                text = await this.transcribeLocally(samples, (msg) => {
                  if (this.activeSessionId === sessionId) {
                    callbacks.onStatus(msg);
                  }
                });
              }

              if (this.activeSessionId !== sessionId) return;

              const clean = text.replace(/\[.*?\]/g, "").trim();
              if (clean) {
                callbacks.onFinal(clean);
              } else {
                callbacks.onEnd();
              }
            } catch (err) {
              if (this.activeSessionId !== sessionId) return;
              const msg =
                err instanceof Error ? err.message : "Não foi possível transcrever sua voz.";
              callbacks.onError(msg);
            }
          })();
        };

        // Monitor de atividade de voz (VAD) para finalizar automaticamente ao parar de falar
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const vadCtx = new AudioCtx();
          this.vadContext = vadCtx;
          const source = vadCtx.createMediaStreamSource(stream);
          const analyser = vadCtx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);

          const dataArr = new Float32Array(analyser.fftSize);
          const startedAt = Date.now();
          let speechDetected = false;
          let lastVoiceAt = startedAt;

          this.vadIntervalId = window.setInterval(() => {
            if (!this.isCapturing || this.activeSessionId !== sessionId) return;
            analyser.getFloatTimeDomainData(dataArr);
            let sum = 0;
            for (let i = 0; i < dataArr.length; i++) {
              sum += dataArr[i] * dataArr[i];
            }
            const rms = Math.sqrt(sum / dataArr.length);
            const now = Date.now();

            if (rms > 0.016) {
              if (!speechDetected) {
                speechDetected = true;
                callbacks.onStatus("Ouvindo sua voz... (clique no microfone para enviar)");
              }
              lastVoiceAt = now;
            }

            // Parada automática: 1.5s de silêncio após fala, 7s sem fala ou 14s de áudio máximo
            const silenceMs = now - lastVoiceAt;
            const elapsedMs = now - startedAt;
            if (
              (speechDetected && silenceMs > 1500) ||
              (!speechDetected && elapsedMs > 7000) ||
              elapsedMs > 14000
            ) {
              this.finishCaptureAndTranscribe();
            }
          }, 90);
        } catch {
          // Fallback sem VAD: usuário finaliza clicando no botão do microfone
        }

        recorder.start(250);
        callbacks.onStatus("Ouvindo... fale agora (ou clique no microfone para finalizar).");
      } catch (err) {
        if (this.activeSessionId !== sessionId) return;
        const raw = err instanceof Error ? err.name || err.message : "";
        const friendly =
          raw === "NotAllowedError" || raw === "PermissionDeniedError"
            ? "Permissão de microfone negada. Libere o microfone nas configurações do Windows."
            : raw === "NotFoundError"
              ? "Nenhum microfone foi encontrado neste computador."
              : "Não foi possível acessar o microfone.";
        callbacks.onError(friendly);
      }
    })();

    return true;
  }

  /**
   * Encerra a gravação e transcreve imediatamente o que já foi falado.
   */
  finishCaptureAndTranscribe(): boolean {
    if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
      this.cancelCurrent = false;
      try {
        this.mediaRecorder.stop();
        return true;
      } catch {
        // segue para limpeza
      }
    }
    return false;
  }

  stopListening(silent = false): void {
    this.cancelCurrent = true;
    this.activeSessionId += 1;
    if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignora se ja parado
      }
    }
    this.releaseCaptureResources();
    if (!silent && this.activeCallbacks) {
      const cb = this.activeCallbacks;
      this.activeCallbacks = null;
      cb.onEnd();
    } else {
      this.activeCallbacks = null;
    }
  }

  isRecording(): boolean {
    return this.isCapturing;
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
