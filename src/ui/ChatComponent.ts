/**
 * Логика чата (фреймворк-независимая часть компонента ChatComponent).
 * React-адаптер живёт в src/components/ChatView.tsx.
 */

import { joinTokens, tokenize } from "../engine/tokenizer";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  ts: number;
}

export const MAX_REPLY_TOKENS = 22;
export const SEED_TOKENS = 8;
export const FALLBACK_REPLY =
  "Я пока не выучил этот ответ. Напишите ещё одну фразу — и модель дополнится.";

export function createMessage(role: ChatMessage["role"], text: string): ChatMessage {
  const id =
    globalThis.crypto?.randomUUID?.() ??
    `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return { id, role, text, ts: Date.now() };
}

/** Берёт хвост реплики как seed для генерации ответа. */
export function buildReplySeed(text: string, maxTokens: number = SEED_TOKENS): string {
  const tokens = tokenize(text);
  if (tokens.length === 0) return "";
  return joinTokens(tokens.slice(-maxTokens));
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isSubmitShortcut(key: string, shiftKey: boolean): boolean {
  return key === "Enter" && !shiftKey;
}

export function conversationToText(messages: ChatMessage[]): string {
  return messages.map((message) => message.text).join("\n");
}

export const CHAT_HINTS: string[] = [
  "Напишите реплику — модель запомнит стиль",
  "Добавьте фразу — модель допишет ответ",
  "Обучите переписку в шторке «Память»",
];
