/**
 * Токенизатор (TypeScript-миррор rust-core/src/tokenizer.rs).
 *
 * Разбивает текст на токены: слова, знаки препинания, переносы строк и эмодзи.
 * Регистр, авторская пунктуация, сленг и дефисы сохраняются без нормализации.
 */

const EMOJI_SEQUENCE = String.raw`\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic})*`;
const KEYCAP = String.raw`[0-9#*]\uFE0F?\u{20E3}`;
const WORD = String.raw`[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*`;

export const TOKEN_PATTERN = new RegExp(
  String.raw`${KEYCAP}|${EMOJI_SEQUENCE}|${WORD}|\n|[^\s]`,
  "gu"
);

/** Токенизирует текст, сохраняя исходный регистр и пунктуацию. */
export function tokenize(text: string): string[] {
  if (!text) return [];

  const normalized = text.replace(/\r\n?/g, "\n");
  const tokens: string[] = [];
  let lastIndex = 0;

  for (const match of normalized.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;

    if (index > lastIndex) {
      for (const char of normalized.slice(lastIndex, index)) {
        if (!/\s/.test(char)) tokens.push(char);
      }
    }

    tokens.push(match[0]);
    lastIndex = index + match[0].length;
  }

  if (lastIndex < normalized.length) {
    for (const char of normalized.slice(lastIndex)) {
      if (!/\s/.test(char)) tokens.push(char);
    }
  }

  return tokens;
}

const NO_SPACE_BEFORE = new Set([",", ".", "!", "?", ";", ":", "%", ")", "]", "}", "…", "·", "»", "”"]);
const NO_SPACE_AFTER = new Set(["(", "[", "{", "«", "“"]);

/** Собирает токены обратно в читаемую строку с корректными пробелами. */
export function joinTokens(tokens: string[]): string {
  let output = "";
  let previous = "";

  for (const token of tokens) {
    if (token === "\n") {
      output = output.replace(/[ \t]+$/, "") + "\n";
      previous = token;
      continue;
    }

    if (
      output.length === 0 ||
      previous === "\n" ||
      NO_SPACE_AFTER.has(previous) ||
      NO_SPACE_BEFORE.has(token)
    ) {
      output += token;
    } else {
      output += ` ${token}`;
    }

    previous = token;
  }

  return output;
}
