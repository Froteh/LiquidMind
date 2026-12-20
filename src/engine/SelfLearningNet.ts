/**
 * SelfLearningNet — TypeScript-миррор rust-core/src/model.rs.
 *
 * Контекстная N-граммная матрица весов (contextSize = 3), механизм внимания
 * к последним токенам и сэмплирование с температурой.
 *
 * - train(text)       — обучить модель на тексте
 * - generate(seed, n, temperature) — сгенерировать продолжение
 * - getStats()        — нейроны / синапсы / токены / контексты
 * - exportWeights()   — JSON для IndexedDB и .json-файлов
 * - importWeights(json) — загрузка весов
 */

import { joinTokens, tokenize } from "./tokenizer";

export const BOS_TOKEN = "‹start›";
export const CONTEXT_SIZE = 3;

export interface ModelStats {
  neurons: number;
  synapses: number;
  tokens: number;
  contexts: number;
  steps: number;
}

export interface EdgePayload {
  context: string[];
  next: string;
  weight: number;
}

export interface ModelPayload {
  format: "ngram-selflearning";
  version: 1;
  contextSize: number;
  vocab: Record<string, number>;
  edges: EdgePayload[];
  totalTokens: number;
  steps: number;
}

const ATTENTION_WEIGHTS = [1, 0.62, 0.38] as const;
const CONTEXT_KEY_SEPARATOR = "\u0001";
const SENTENCE_END = /[.!?…]$/;

function contextKey(context: string[]): string {
  return context.join(CONTEXT_KEY_SEPARATOR);
}

function splitContextKey(key: string): string[] {
  return key.split(CONTEXT_KEY_SEPARATOR);
}

function sampleFrom(distribution: Map<string, number>, temperature: number): string | null {
  if (distribution.size === 0) return null;

  const safeTemperature = Math.min(Math.max(temperature, 0.05), 3);
  const entries: Array<{ token: string; weight: number }> = [];
  let total = 0;

  for (const [token, weight] of distribution) {
    const powered = Math.pow(weight, 1 / safeTemperature);
    if (!Number.isFinite(powered) || powered <= 0) continue;
    entries.push({ token, weight: powered });
    total += powered;
  }

  if (entries.length === 0 || total <= 0) return null;

  let cursor = Math.random() * total;
  for (const entry of entries) {
    cursor -= entry.weight;
    if (cursor <= 0) return entry.token;
  }

  return entries[entries.length - 1].token;
}

export class SelfLearningNet {
  private readonly contextSize: number;
  private contexts = new Map<string, Map<string, number>>();
  private contextIndex = new Map<string, Set<string>>();
  private vocab = new Map<string, number>();
  private totalTokens = 0;
  private steps = 0;

  constructor(contextSize: number = CONTEXT_SIZE) {
    this.contextSize = Math.max(1, Math.min(6, Math.trunc(contextSize)));
  }

  /** Обучает модель на тексте: разбивает на предложения и обновляет матрицу весов. */
  train(text: string): ModelStats {
    const tokens = tokenize(text);
    if (tokens.length === 0) return this.getStats();

    for (const token of tokens) {
      this.vocab.set(token, (this.vocab.get(token) ?? 0) + 1);
    }

    for (const segment of this.segmentTokens(tokens)) {
      const padded = new Array<string>(this.contextSize).fill(BOS_TOKEN).concat(segment);
      for (let index = this.contextSize; index < padded.length; index += 1) {
        this.addEdge(padded.slice(index - this.contextSize, index), padded[index]);
      }
    }

    this.totalTokens += tokens.length;
    this.steps += 1;
    return this.getStats();
  }

  /** Генерирует текст, стартуя от seed; при недоступном контексте — с начала предложения. */
  generate(seed: string, maxTokens = 24, temperature = 1): string {
    const seedTokens = tokenize(seed);

    if (this.vocab.size === 0) {
      return joinTokens(seedTokens).trim();
    }

    const limit = Math.max(1, Math.min(256, Math.trunc(maxTokens)));
    const recent = seedTokens.slice(-this.contextSize);
    while (recent.length < this.contextSize) recent.unshift(BOS_TOKEN);

    const produced: string[] = [];
    let restarted = false;

    while (produced.length < limit) {
      const nextToken = this.attend(recent, temperature);

      if (!nextToken) {
        if (!restarted) {
          produced.length = 0;
          recent.length = 0;
          for (let index = 0; index < this.contextSize; index += 1) recent.push(BOS_TOKEN);
          restarted = true;
          continue;
        }
        break;
      }

      produced.push(nextToken);
      recent.push(nextToken);
      if (recent.length > this.contextSize) recent.shift();

      if (SENTENCE_END.test(nextToken)) break;
    }

    return joinTokens(produced).trim();
  }

  /** Внимание к последним токенам: выбираем контекст по суффиксному совпадению. */
  private attend(recent: string[], temperature: number): string | null {
    const lastToken = recent[recent.length - 1];
    const candidateKeys = this.contextIndex.get(lastToken);

    // Нет контекста — возвращаем null, чтобы generate перезапустился
    // с начала предложения вместо случайного токена из словаря.
    if (!candidateKeys || candidateKeys.size === 0) {
      return null;
    }

    const scored: Array<{ key: string; score: number }> = [];

    for (const key of candidateKeys) {
      const similarity = this.attentionScore(splitContextKey(key), recent);
      if (similarity > 0) scored.push({ key, score: similarity });
    }

    if (scored.length === 0) return null;

    // Точное совпадение всего контекста — детерминированный выбор.
    const maxScore = ATTENTION_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
    const exact = scored.find((entry) => entry.score >= maxScore - 0.000001);

    let chosenKey: string;

    if (exact) {
      chosenKey = exact.key;
    } else {
      const weights = scored.map((entry) => Math.exp(4 * entry.score));
      const total = weights.reduce((sum, weight) => sum + weight, 0);

      let cursor = Math.random() * total;
      chosenKey = scored[scored.length - 1].key;

      for (let index = 0; index < scored.length; index += 1) {
        cursor -= weights[index];
        if (cursor <= 0) {
          chosenKey = scored[index].key;
          break;
        }
      }
    }

    const nextMap = this.contexts.get(chosenKey);
    return nextMap ? sampleFrom(nextMap, temperature) : null;
  }

  private attentionScore(context: string[], recent: string[]): number {
    let score = 0;

    for (let offset = 0; offset < this.contextSize; offset += 1) {
      const fromEnd = this.contextSize - 1 - offset;
      if (context[fromEnd] === recent[fromEnd]) {
        score += ATTENTION_WEIGHTS[offset] ?? 0;
      } else {
        break;
      }
    }

    return score;
  }

  getStats(): ModelStats {
    let synapses = 0;
    for (const nextMap of this.contexts.values()) {
      synapses += nextMap.size;
    }

    return {
      neurons: this.vocab.size,
      synapses,
      tokens: this.totalTokens,
      contexts: this.contexts.size,
      steps: this.steps,
    };
  }

  /** Самые частые токены словаря — для визуализации «словаря». */
  getTopTokens(limit = 10): Array<{ token: string; weight: number }> {
    return [...this.vocab.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, Math.max(1, limit))
      .map(([token, weight]) => ({ token, weight }));
  }

  exportWeights(): string {
    const edges: EdgePayload[] = [];

    for (const [key, nextMap] of this.contexts) {
      const context = splitContextKey(key);
      for (const [next, weight] of nextMap) {
        edges.push({ context, next, weight });
      }
    }

    const payload: ModelPayload = {
      format: "ngram-selflearning",
      version: 1,
      contextSize: this.contextSize,
      vocab: Object.fromEntries(this.vocab),
      edges,
      totalTokens: this.totalTokens,
      steps: this.steps,
    };

    return JSON.stringify(payload);
  }

  importWeights(json: string): ModelStats {
    const payload = JSON.parse(json) as Partial<ModelPayload> | null;

    if (!payload || typeof payload !== "object") {
      throw new Error("Некорректный формат весов: ожидается JSON-объект");
    }

    this.contexts.clear();
    this.contextIndex.clear();
    this.vocab.clear();

    if (payload.vocab && typeof payload.vocab === "object") {
      for (const [token, weight] of Object.entries(payload.vocab)) {
        if (
          typeof token === "string" &&
          typeof weight === "number" &&
          Number.isFinite(weight) &&
          weight > 0
        ) {
          this.vocab.set(token, weight);
        }
      }
    }

    const edges = Array.isArray(payload.edges) ? payload.edges : [];

    for (const edge of edges) {
      if (
        !edge ||
        !Array.isArray(edge.context) ||
        typeof edge.next !== "string" ||
        typeof edge.weight !== "number" ||
        !Number.isFinite(edge.weight)
      ) {
        continue;
      }

      const context = edge.context
        .filter((token): token is string => typeof token === "string")
        .slice(-this.contextSize);

      if (context.length !== this.contextSize) continue;

      const key = contextKey(context);
      let nextMap = this.contexts.get(key);

      if (!nextMap) {
        nextMap = new Map<string, number>();
        this.contexts.set(key, nextMap);
        const lastToken = context[context.length - 1];
        let keys = this.contextIndex.get(lastToken);
        if (!keys) {
          keys = new Set<string>();
          this.contextIndex.set(lastToken, keys);
        }
        keys.add(key);
      }

      nextMap.set(edge.next, (nextMap.get(edge.next) ?? 0) + edge.weight);
    }

    this.totalTokens =
      typeof payload.totalTokens === "number" && Number.isFinite(payload.totalTokens)
        ? payload.totalTokens
        : 0;
    this.steps =
      typeof payload.steps === "number" && Number.isFinite(payload.steps) ? payload.steps : 0;

    return this.getStats();
  }

  reset(): void {
    this.contexts.clear();
    this.contextIndex.clear();
    this.vocab.clear();
    this.totalTokens = 0;
    this.steps = 0;
  }

  private addEdge(context: string[], next: string): void {
    const key = contextKey(context);
    let nextMap = this.contexts.get(key);

    if (!nextMap) {
      nextMap = new Map<string, number>();
      this.contexts.set(key, nextMap);
      const lastToken = context[context.length - 1];
      let keys = this.contextIndex.get(lastToken);
      if (!keys) {
        keys = new Set<string>();
        this.contextIndex.set(lastToken, keys);
      }
      keys.add(key);
    }

    nextMap.set(next, (nextMap.get(next) ?? 0) + 1);
  }

  /** Разбивает токены на предложения по точкам, восклицательным знакам и переносам. */
  private segmentTokens(tokens: string[]): string[][] {
    const segments: string[][] = [];
    let current: string[] = [];

    for (const token of tokens) {
      current.push(token);
      if (token === "\n" || SENTENCE_END.test(token)) {
        if (current.some((part) => part !== "\n")) segments.push(current);
        current = [];
      }
    }

    if (current.some((part) => part !== "\n")) segments.push(current);
    return segments;
  }
}
