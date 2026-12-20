/**
 * Точка входа приложения.
 * Рендерит React-интерфейс и запускает асинхронную инициализацию локального
 * движка (в production-сборке rust-core компилируется в WebAssembly).
 */

import { StrictMode, createElement } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { bootstrap } from "./engine/runtime";

import "./index.css";
import "./styles/tokens.css";
import "./styles/liquid-glass.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Корневой элемент #root не найден");
}

createRoot(container).render(
  createElement(StrictMode, null, createElement(App))
);

// Тёплый старт ядра: App использует тот же мемоизированный promise.
void bootstrap().catch((error: unknown) => {
  console.error("[main] Не удалось запустить движок", error);
});
