import { useEffect, useRef, useState } from "react";
import {
  ArrowUpIcon,
  DatabaseIcon,
  SparkleIcon,
  TrashIcon,
} from "../ui/icons";
import {
  CHAT_HINTS,
  formatClock,
  isSubmitShortcut,
  type ChatMessage,
} from "../ui/ChatComponent";

interface ChatViewProps {
  messages: ChatMessage[];
  isTyping: boolean;
  temperature: number;
  storageLabel: string;
  ready: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
  onOpenMemory: () => void;
}

export function ChatView({
  messages,
  isTyping,
  temperature,
  storageLabel,
  ready,
  onSend,
  onClear,
  onOpenMemory,
}: ChatViewProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, isTyping]);

  const canSend = draft.trim().length > 0 && ready;

  const submit = () => {
    if (!canSend) return;
    onSend(draft);
    setDraft("");
  };

  return (
    <div className="glass edge-shine flex flex-col rounded-[28px] p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3 px-1.5 pb-3 pt-1 sm:px-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/80">
            <SparkleIcon className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white/90">Переписка</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/35">
              <span className="status-dot" style={{ width: 5, height: 5 }} />
              обучение в реальном времени
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="glass-chip chip-sm-hide">T = {temperature.toFixed(2)}</span>
          <button
            type="button"
            className="icon-btn lg:hidden"
            onClick={onOpenMemory}
            aria-label="Открыть память модели"
          >
            <DatabaseIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onClear}
            aria-label="Очистить переписку"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="glass-scroll relative h-[46vh] min-h-[280px] max-h-[460px] space-y-3 overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/20 px-3 py-4 sm:h-[420px]"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <SparkleIcon className="h-5 w-5 text-white/25" />
            <p className="max-w-xs text-sm leading-relaxed text-white/40">
              Начните диалог: модель запомнит ваш стиль и ответит своими токенами.
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {CHAT_HINTS.map((hint) => (
                <span key={hint} className="glass-chip">
                  {hint}
                </span>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => <MessageBubble key={message.id} message={message} />)
        )}

        {isTyping && <TypingBubble />}
      </div>

      <div className="mt-3 flex items-end gap-2 rounded-2xl border border-white/[0.06] bg-black/25 p-2">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (isSubmitShortcut(event.key, event.shiftKey)) {
              event.preventDefault();
              submit();
            }
          }}
          rows={2}
          disabled={!ready}
          placeholder={
            ready
              ? "Напишите реплику — модель выучит ваш стиль…"
              : "Инициализация локального ядра…"
          }
          className="glass-scroll max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-relaxed text-white/90 placeholder:text-white/30 focus:outline-none"
          aria-label="Сообщение модели"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!canSend}
          className="send-btn"
          aria-label="Отправить сообщение"
        >
          <ArrowUpIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 px-1.5 text-[10px] text-white/30">
        <span>Enter — отправить · Shift + Enter — перенос</span>
        <span className="mono hidden truncate sm:inline">{storageLabel}</span>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={
          isUser
            ? "max-w-[86%] rounded-[22px] rounded-br-[8px] border border-white/10 bg-white/[0.13] px-3.5 py-2.5 text-[14px] leading-relaxed text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_-18px_rgba(0,0,0,0.9)]"
            : "glass glass--soft max-w-[92%] rounded-[22px] rounded-bl-[8px] px-3.5 py-3 text-[14px] leading-relaxed text-white/85"
        }
      >
        {message.text}
      </div>
      <span className="mt-1 px-1 text-[10px] text-white/25">
        {isUser ? "вы" : "модель"} · {formatClock(message.ts)}
      </span>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex items-start">
      <div className="glass glass--soft flex items-center gap-1.5 rounded-[22px] rounded-bl-[8px] px-4 py-3">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
    </div>
  );
}
