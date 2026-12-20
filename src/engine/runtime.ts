/**
 * Runtime-оркестратор: единый экземпляр движка, мемоизированная инициализация
 * и сохранение весов в IndexedDB. Используется и entry-точкой, и UI.
 */

import { SelfLearningNet, type ModelStats } from "./SelfLearningNet";
import { DEFAULT_CORPUS_TEXT } from "./demo-corpus";
import { ACTIVE_MODEL_ID, modelStorage } from "../storage/indexed-db";

export const engine = new SelfLearningNet();

export interface EngineBoot {
  stats: ModelStats;
  restored: boolean;
}

let bootPromise: Promise<EngineBoot> | null = null;

/**
 * Асинхронный старт: загружает веса из IndexedDB или обучает демо-корпус.
 * Promise мемоизирован, поэтому несколько вызовов не дублируют инициализацию.
 */
export function bootstrap(): Promise<EngineBoot> {
  if (!bootPromise) {
    bootPromise = (async () => {
      let restored = false;

      try {
        await modelStorage.init();
        const record = await modelStorage.loadModel(ACTIVE_MODEL_ID);
        if (record?.payload) {
          engine.importWeights(record.payload);
          restored = true;
        }
      } catch (error) {
        console.warn("[runtime] IndexedDB недоступна, стартуем с демо-корпуса", error);
      }

      if (!restored) {
        engine.train(DEFAULT_CORPUS_TEXT);
        try {
          await persistEngine();
        } catch (error) {
          console.warn("[runtime] Не удалось сохранить демо-модель", error);
        }
      }

      return { stats: engine.getStats(), restored };
    })();

    bootPromise.catch(() => {
      bootPromise = null;
    });
  }

  return bootPromise;
}

/** Сериализует текущие веса и кладёт их в IndexedDB. */
export async function persistEngine(): Promise<void> {
  await modelStorage.init();
  await modelStorage.saveModel({
    id: ACTIVE_MODEL_ID,
    label: "active",
    payload: engine.exportWeights(),
  });
}

export function trainEngine(text: string): ModelStats {
  return engine.train(text);
}

export function reseedEngine(): ModelStats {
  engine.reset();
  return engine.train(DEFAULT_CORPUS_TEXT);
}
