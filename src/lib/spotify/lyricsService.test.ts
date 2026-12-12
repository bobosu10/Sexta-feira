import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLyricsCache,
  fetchTrackLyrics,
  findActiveLyricIndex,
  normalizeTrackQuery,
  parseSyncedLyrics,
} from "./lyricsService";

describe("lyricsService — parser LRC, normalização e busca LRCLIB", () => {
  beforeEach(() => {
    clearLyricsCache();
    vi.restoreAllMocks();
  });

  it("faz parse de letras LRC com timestamps simples, múltiplos e ordenação correta", () => {
    const lrc = [
      "[ar:The Weeknd]",
      "[00:25.50] Look what you've done",
      "[00:12.10][01:05.00] I'm a starboy",
      "[00:18.250] House so empty",
      "[00:30.00]",
    ].join("\n");

    const parsed = parseSyncedLyrics(lrc);
    expect(parsed).toEqual([
      { timeMs: 12_100, text: "I'm a starboy" },
      { timeMs: 18_250, text: "House so empty" },
      { timeMs: 25_500, text: "Look what you've done" },
      { timeMs: 65_000, text: "I'm a starboy" },
    ]);

    expect(findActiveLyricIndex(parsed, 5_000)).toBe(-1);
    expect(findActiveLyricIndex(parsed, 12_000)).toBe(0);
    expect(findActiveLyricIndex(parsed, 20_000)).toBe(1);
    expect(findActiveLyricIndex(parsed, 70_000)).toBe(3);
  });

  it("normaliza sufixos comuns de streaming sem corromper títulos normais", () => {
    expect(normalizeTrackQuery("Starboy (feat. Daft Punk)")).toBe("Starboy");
    expect(normalizeTrackQuery("Bohemian Rhapsody - Remastered 2011")).toBe("Bohemian Rhapsody");
    expect(normalizeTrackQuery("Sonho (Ao Vivo)")).toBe("Sonho");
    expect(normalizeTrackQuery("この夜に乾杯")).toBe("この夜に乾杯");
  });

  it("busca letra sincronizada via /api/get, usa cache em memória e faz fallback via /api/search", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            syncedLyrics: "[00:10.00] Primeira linha\n[00:20.00] Segunda linha",
            plainLyrics: "Primeira linha\nSegunda linha",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const first = await fetchTrackLyrics("Starboy", "The Weeknd", 230_000);
    expect(first.status).toBe("found");
    expect(first.syncedLines).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Segunda chamada usa cache sem nova requisição
    const cached = await fetchTrackLyrics("Starboy", "The Weeknd", 230_000);
    expect(cached).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Quando /api/get retorna 404, recorre ao /api/search escolhendo melhor resultado
    fetchMock
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            { trackName: "Sonho", duration: 255, plainLyrics: "Verso único" },
            { trackName: "Sonho", duration: 256, syncedLyrics: "[00:08.00] Verso sincronizado" },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const fallback = await fetchTrackLyrics("Sonho (Ao Vivo)", "Atitude 67", 256_000);
    expect(fallback.status).toBe("found");
    expect(fallback.syncedLines[0]?.text).toBe("Verso sincronizado");
  });

  it("identifica faixas instrumentais corretamente", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ instrumental: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await fetchTrackLyrics("Orion", "Metallica", 507_000);
    expect(res.status).toBe("instrumental");
  });
});
