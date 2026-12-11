import { describe, expect, it } from "vitest";
import {
  calculateExerciseVolume,
  calculatePaceSecPerKm,
  calculatePlanVolume,
  calculateSpeedKmh,
  formatDurationClock,
  formatPace,
  getTimerDisplaySeconds,
  type WorkoutTimerSnapshot,
} from "./workoutUtils";

describe("workoutUtils — cálculos de pace, volume e timers", () => {
  it("calcula pace (min/km) e velocidade (km/h) corretamente", () => {
    // 5 km em 25:00 (1500s) => 5:00 /km e 12.0 km/h
    expect(calculatePaceSecPerKm(5, 1500)).toBe(300);
    expect(formatPace(300)).toBe("5:00 /km");
    expect(calculateSpeedKmh(5, 1500)).toBe(12);

    // 10 km em 49:10 (2950s) => 4:55 /km
    expect(calculatePaceSecPerKm(10, 2950)).toBe(295);
    expect(formatPace(295)).toBe("4:55 /km");

    // Entradas invalidas retornam null / traço
    expect(calculatePaceSecPerKm(0, 1200)).toBeNull();
    expect(calculatePaceSecPerKm(5, 0)).toBeNull();
    expect(formatPace(null)).toBe("—");
  });

  it("calcula volume de musculação e formata relógio", () => {
    expect(calculateExerciseVolume(4, "8-10", 60)).toBe(1920);
    expect(
      calculatePlanVolume([
        { sets: 4, reps: "10", weightKg: 50 },
        { sets: 3, reps: "12", weightKg: 20 },
      ])
    ).toBe(2720);

    expect(formatDurationClock(90)).toBe("01:30");
    expect(formatDurationClock(3665)).toBe("1:01:05");
  });

  it("calcula segundos restantes para descanso e decorridos para cronômetro", () => {
    const restTimer: WorkoutTimerSnapshot = {
      mode: "rest",
      status: "running",
      label: "Descanso",
      durationSec: 60,
      startedAtMs: 10_000,
      accumulatedMs: 0,
      updatedAtMs: 10_000,
    };
    expect(getTimerDisplaySeconds(restTimer, 25_000)).toBe(45);
    expect(getTimerDisplaySeconds(restTimer, 80_000)).toBe(0);

    const stopwatch: WorkoutTimerSnapshot = {
      mode: "stopwatch",
      status: "running",
      label: "Treino A",
      durationSec: 0,
      startedAtMs: 10_000,
      accumulatedMs: 30_000,
      updatedAtMs: 10_000,
    };
    expect(getTimerDisplaySeconds(stopwatch, 25_000)).toBe(45);
  });
});
