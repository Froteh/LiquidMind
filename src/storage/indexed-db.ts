/**
 * Типизированное хранилище весов на IndexedDB.
 * Хранит сериализованный JSON Rust/TS-модели и умеет экспорт/импорт .json.
 */

export interface StoredModelRecord {
  id: string;
  label: string;
  payload: string;
  savedAt: number;
}

export const ACTIVE_MODEL_ID = "active";

const DB_NAME = "liquid-glass-ngram";
const STORE_NAME = "models";
const DB_VERSION = 1;

export class ModelStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  /** Открывает (или создаёт) базу. Обработка ошибок — сброс кэша promise. */
  init(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new Error("IndexedDB недоступна в этом окружении"));
          return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB: ошибка открытия"));
      });

      this.dbPromise.catch(() => {
        this.dbPromise = null;
      });
    }

    return this.dbPromise;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await this.init();

    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = action(tx.objectStore(STORE_NAME));

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB: ошибка запроса"));
      tx.onabort = () => reject(new Error("IndexedDB: транзакция прервана"));
    });
  }

  async saveModel(record: Omit<StoredModelRecord, "savedAt">): Promise<IDBValidKey> {
    return this.run("readwrite", (store) =>
      store.put({ ...record, savedAt: Date.now() })
    );
  }

  async loadModel(id: string): Promise<StoredModelRecord | null> {
    const result = await this.run<StoredModelRecord | undefined>("readonly", (store) =>
      store.get(id)
    );
    return result ?? null;
  }

  async listModels(): Promise<StoredModelRecord[]> {
    const result = await this.run<StoredModelRecord[]>("readonly", (store) =>
      store.getAll() as IDBRequest<StoredModelRecord[]>
    );
    return result ?? [];
  }

  async deleteModel(id: string): Promise<void> {
    await this.run("readwrite", (store) => store.delete(id));
  }
}

export const modelStorage = new ModelStorage();

/** Скачивает строку как .json файл. */
export function downloadJson(filename: string, payload: string): void {
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Читает выбранный пользователем .json файл. */
export function readJsonFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Не удалось прочитать файл"));

    reader.readAsText(file);
  });
}
