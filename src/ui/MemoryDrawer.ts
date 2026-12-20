/**
 * Логика шторки памяти (фреймворк-независимая часть компонента MemoryDrawer).
 * React-адаптер живёт в src/components/MemoryDrawerView.tsx.
 */

import type { ModelStats } from "../engine/SelfLearningNet";

export function formatCompact(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("ru-RU").format(Math.round(value));
}

/** Детерминированная «весовая матрица» для визуализации связей. */
export function buildWeightMatrix(seed: number, rows = 6, cols = 12): number[] {
  const count = Math.max(1, rows * cols);

  return Array.from({ length: count }, (_, index) => {
    const raw = Math.sin((index + 1) * 12.9898 + seed * 0.013) * 43758.5453;
    return raw - Math.floor(raw);
  });
}

export interface StatTile {
  label: string;
  value: number;
  hint: string;
}

export function buildStatTiles(stats: ModelStats): StatTile[] {
  return [
    { label: "Нейроны", value: stats.neurons, hint: "уникальные токены в словаре" },
    { label: "Синапсы", value: stats.synapses, hint: "связи «контекст → токен»" },
    { label: "Токены", value: stats.tokens, hint: "всего обучено токенов" },
    { label: "Контексты", value: stats.contexts, hint: "уникальных N-грамм" },
  ];
}

export const STORAGE_LABELS: Record<string, string> = {
  boot: "Инициализация памяти…",
  saved: "Сохранено в IndexedDB",
  saving: "Сохранение весов…",
  error: "Память недоступна",
  demo: "Демо-корпус обучен",
};
