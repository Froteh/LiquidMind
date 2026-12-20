import { useCallback, useEffect, useRef, useState } from "react";
import { Architecture } from "./ui/Architecture";
import { AmbientBackground, Footer, TopBar } from "./ui/Chrome";
import { Hero } from "./ui/Hero";
import { ChatView } from "./components/ChatView";
import { MemoryDrawerView } from "./components/MemoryDrawerView";
import { bootstrap, engine, persistEngine, reseedEngine } from "./engine/runtime";
import { DEFAULT_CORPUS_TEXT } from "./engine/demo-corpus";
import type { ModelStats } from "./engine/SelfLearningNet";
import { downloadJson, readJsonFile } from "./storage/indexed-db";
import {
  FALLBACK_REPLY,
  buildReplySeed,
  conversationToText,
  createMessage,
  MAX_REPLY_TOKENS,
  type ChatMessage,
} from "./ui/ChatComponent";
import { STORAGE_LABELS } from "./ui/MemoryDrawer";

const EMPTY_STATS: ModelStats = {
  neurons: 0,
  synapses: 0,
  tokens: 0,
  contexts: 0,
  steps: 0,
};

export default function App() {
  const [stats, setStats] = useState<ModelStats>(EMPTY_STATS);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [temperature, setTemperature] = useState(0.9);
  const [isTyping, setIsTyping] = useState(false);
  const [ready, setReady] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [corpusText, setCorpusText] = useState(() =>
    DEFAULT_CORPUS_TEXT.split("\n").slice(0, 3).join(" ")
  );
  const [storageLabel, setStorageLabel] = useState(STORAGE_LABELS.boot);
  const [notice, setNotice] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  const temperatureRef = useRef(temperature);

  useEffect(() => {
    temperatureRef.current = temperature;
  }, [temperature]);

  useEffect(() => {
    let alive = true;

    bootstrap()
      .then(({ stats: bootStats, restored }) => {
        if (!alive) return;

        setStats(bootStats);
        setStorageLabel(restored ? STORAGE_LABELS.saved : STORAGE_LABELS.demo);
        setMessages([
          createMessage(
            "assistant",
            restored
              ? "Рады видеть вас снова. Веса загружены из IndexedDB — продолжаем учиться."
              : "Привет. Я контекстная N-граммная модель, живущая в браузере. Напишите реплику — я запомню ваш стиль и отвечу."
          ),
        ]);
        setReady(true);
      })
      .catch((error: unknown) => {
        console.error("[app] bootstrap failed", error);
        if (!alive) return;

        setStorageLabel(STORAGE_LABELS.error);
        setMessages([
          createMessage(
            "assistant",
            "Ядро не запустилось. Проверьте консоль и перезагрузите страницу."
          ),
        ]);
        setReady(true);
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!memoryOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMemoryOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [memoryOpen]);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  const refreshStats = useCallback(() => {
    setStats(engine.getStats());
  }, []);

  const saveNow = useCallback(() => {
    setStorageLabel(STORAGE_LABELS.saving);

    persistEngine()
      .then(() => setStorageLabel(STORAGE_LABELS.saved))
      .catch((error: unknown) => {
        console.warn("[app] persist failed", error);
        setStorageLabel(STORAGE_LABELS.error);
      });
  }, []);

  const handleSend = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || !ready) return;

      setMessages((previous) => [...previous, createMessage("user", text)]);
      engine.train(text);
      refreshStats();
      saveNow();
      setIsTyping(true);

      const timer = window.setTimeout(() => {
        const reply = engine.generate(
          buildReplySeed(text),
          MAX_REPLY_TOKENS,
          temperatureRef.current
        );

        setMessages((previous) => [
          ...previous,
          createMessage("assistant", reply || FALLBACK_REPLY),
        ]);
        setIsTyping(false);
        timersRef.current = timersRef.current.filter((id) => id !== timer);
      }, 620);

      timersRef.current.push(timer);
    },
    [ready, refreshStats, saveNow]
  );

  const handleClear = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsTyping(false);
    setMessages([]);
    showNotice("Переписка очищена");
  }, [showNotice]);

  const handleTrainCorpus = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        showNotice("Вставьте текст для обучения");
        return;
      }

      engine.train(trimmed);
      refreshStats();
      saveNow();
      showNotice(`Выучено ${trimmed.length.toLocaleString("ru-RU")} символов`);
    },
    [refreshStats, saveNow, showNotice]
  );

  const handleTrainConversation = useCallback(() => {
    const text = conversationToText(messages);
    if (!text.trim()) {
      showNotice("Переписка пока пуста");
      return;
    }

    engine.train(text);
    refreshStats();
    saveNow();
    showNotice("Переписка добавлена в модель");
  }, [messages, refreshStats, saveNow, showNotice]);

  const handleExport = useCallback(() => {
    try {
      downloadJson(
        `ngram-weights-${new Date().toISOString().slice(0, 10)}.json`,
        engine.exportWeights()
      );
      showNotice("Веса экспортированы в .json");
    } catch (error) {
      console.error("[app] export failed", error);
      showNotice("Не удалось экспортировать веса");
    }
  }, [showNotice]);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const payload = await readJsonFile(file);
        engine.importWeights(payload);
        refreshStats();
        await persistEngine().catch(() => undefined);
        setStorageLabel(STORAGE_LABELS.saved);
        showNotice("Веса импортированы и сохранены");
      } catch (error) {
        console.error("[app] import failed", error);
        showNotice("Не удалось импортировать .json");
      }
    },
    [refreshStats, showNotice]
  );

  const handleReset = useCallback(() => {
    reseedEngine();
    refreshStats();
    saveNow();
    setMessages([
      createMessage(
        "assistant",
        "Память очищена. Демо-корпус загружен — начинаем заново."
      ),
    ]);
    showNotice("Память очищена");
  }, [refreshStats, saveNow, showNotice]);

  return (
    <div className="relative min-h-screen">
      <AmbientBackground />
      <TopBar status="локально" />

      <main className="relative mx-auto w-full max-w-[var(--content-max)] px-4 pb-16 sm:px-6">
        <Hero stats={stats} ready={ready} />

        <section id="demo" className="relative mt-16 scroll-mt-28 sm:mt-20">
          <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="label-xs">Рабочая поверхность</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white/95 sm:text-3xl">
                Говорите с моделью
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="glass-chip">
                <span className="status-dot" style={{ width: 5, height: 5 }} />
                T = {temperature.toFixed(2)}
              </span>
              <span className="glass-chip chip-sm-hide">N = 3</span>
              <span className="glass-chip chip-sm-hide">IndexedDB</span>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.95fr)]">
            <ChatView
              messages={messages}
              isTyping={isTyping}
              temperature={temperature}
              storageLabel={storageLabel}
              ready={ready}
              onSend={handleSend}
              onClear={handleClear}
              onOpenMemory={() => setMemoryOpen(true)}
            />

            <MemoryDrawerView
              open={memoryOpen}
              stats={stats}
              temperature={temperature}
              corpusText={corpusText}
              storageLabel={storageLabel}
              onClose={() => setMemoryOpen(false)}
              onTemperatureChange={setTemperature}
              onCorpusTextChange={setCorpusText}
              onTrainCorpus={handleTrainCorpus}
              onTrainConversation={handleTrainConversation}
              onExport={handleExport}
              onImportFile={handleImportFile}
              onReset={handleReset}
            />
          </div>
        </section>

        <Architecture />
        <Footer />
      </main>

      {memoryOpen && (
        <div
          className="memory-backdrop lg:hidden"
          onClick={() => setMemoryOpen(false)}
          aria-hidden="true"
        />
      )}

      <NoticeToast notice={notice} />
    </div>
  );
}

function NoticeToast({ notice }: { notice: string | null }) {
  if (!notice) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
      <div className="glass glass--soft rounded-full px-4 py-2.5 text-xs text-white/80">
        {notice}
      </div>
    </div>
  );
}
