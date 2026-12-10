import { HI_SCORE_KEY, INITIAL_HI_SCORE } from "./constants.ts";

export interface ScoreStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function storageFailure(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "SecurityError" || error.name === "QuotaExceededError")
  );
}

function isScoreStorage(value: unknown): value is ScoreStorage {
  if (value == null || typeof value !== "object") return false;
  if (!("getItem" in value) || !("setItem" in value)) return false;
  return typeof value.getItem === "function" && typeof value.setItem === "function";
}

function openStorage(storage: ScoreStorage | undefined): ScoreStorage {
  if (storage != null) return storage;
  const candidate: unknown = globalThis.localStorage;
  if (!isScoreStorage(candidate)) {
    throw new DOMException("localStorage is unavailable", "SecurityError");
  }
  return candidate;
}

function storedHiScore(saved: string | null): number {
  if (saved == null || !/^\d+$/.test(saved)) return INITIAL_HI_SCORE;
  const value = Number(saved);
  if (!Number.isSafeInteger(value)) return INITIAL_HI_SCORE;
  return value;
}

export function readHiScore(storage?: ScoreStorage): number {
  try {
    return storedHiScore(openStorage(storage).getItem(HI_SCORE_KEY));
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return INITIAL_HI_SCORE;
  }
}

export function saveHiScore(value: number, storage?: ScoreStorage): boolean {
  if (!Number.isSafeInteger(value) || value < 0) return false;
  try {
    openStorage(storage).setItem(HI_SCORE_KEY, String(value));
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}
