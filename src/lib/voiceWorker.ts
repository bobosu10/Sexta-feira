import { env, pipeline } from "@huggingface/transformers";

// Garante cache local persistente no WebView2 sem tentar ler filesystem Node
env.allowLocalModels = false;
env.useBrowserCache = true;

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let transcriberPromise: Promise<AsrPipeline> | null = null;

async function getTranscriber(): Promise<AsrPipeline> {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const pipe = await pipeline(
        "automatic-speech-recognition",
        "onnx-community/whisper-tiny",
        {
          dtype: "q8",
          device: "wasm",
          progress_callback: (info: { status?: string; progress?: number }) => {
            if (typeof info.progress === "number") {
              self.postMessage({
                type: "progress",
                progress: Math.round(info.progress),
              });
            }
          },
        }
      );
      return pipe as unknown as AsrPipeline;
    })().catch((err) => {
      transcriberPromise = null;
      throw err;
    });
  }
  return transcriberPromise;
}

self.addEventListener(
  "message",
  async (event: MessageEvent<{ type: string; id: number; audio?: Float32Array }>) => {
    const { type, id, audio } = event.data;
    if (type !== "transcribe" || !audio) return;

    try {
      const transcriber = await getTranscriber();
      self.postMessage({ type: "status", id, status: "Transcrevendo sua voz..." });

      const output = await transcriber(audio, {
        language: "portuguese",
        task: "transcribe",
        chunk_length_s: 20,
        stride_length_s: 4,
      });

      const rawText = Array.isArray(output) ? output[0]?.text ?? "" : output?.text ?? "";
      self.postMessage({
        type: "result",
        id,
        text: rawText.trim(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao transcrever áudio no motor local.";
      self.postMessage({ type: "error", id, message });
    }
  }
);
