# ngram/wasm — самообучающаяся языковая модель в браузере

Монохромный open-source проект на **Rust (WebAssembly) + TypeScript + Vite**:
контекстная N-граммная модель, которая обучается на вашей переписке прямо
в браузере, хранит веса в **IndexedDB** и отвечает без серверов и API.

Интерфейс — независимый UI-кит **Liquid Glass Monochrome**: глубокий графит
`#0D0E10`, серебро, матовое стекло с `backdrop-filter: blur(28px) saturate(140%)`,
блик на гранях и тактильная микро-анимация `scale(0.97)`.

> **Важно:** в этом стенде ядро продублировано на TypeScript
> (`src/engine/SelfLearningNet.ts`), чтобы страница запускалась без компиляции
> Wasm. Канонический Rust-источник — в `rust-core/`, он собирается в
> WebAssembly-пакет через `wasm-pack` (см. CI).

---

## 1. Архитектура

```
rust-core/                     # Переиспользуемый Wasm-движок
  Cargo.toml                   # cdylib + rlib, wasm-bindgen, serde
  src/
    tokenizer.rs               # слова, пунктуация, эмодзи, \n
    model.rs                   # SelfLearningNet: N-граммы, внимание, температура
    lib.rs                     # #[wasm_bindgen] экспорт в JS

src/
  main.ts                      # точка входа: старт движка + React
  App.tsx                      # оркестровка состояния приложения
  engine/
    tokenizer.ts               # TypeScript-миррор токенизатора
    SelfLearningNet.ts         # TypeScript-миррор ядра
    demo-corpus.ts             # демо-корпус и чипы
    runtime.ts                 #ingleton движка + мемоизированный bootstrap
  storage/
    indexed-db.ts              # типизированное хранилище весов + .json
  styles/
    tokens.css                 # дизайн-токеныLiquid Glass
    liquid-glass.css           # независимый UI-кит
  ui/
    ChatComponent.ts           # логика чата (фреймворк-независимая)
    MemoryDrawer.ts            # метрики и матрица (фреймворк-независимая)
    Hero.tsx · Chrome.tsx · Architecture.tsx · icons.tsx
  components/
    ChatView.tsx               # React-адаптер чата
    MemoryDrawerView.tsx       # React-адаптер шторки памяти

.github/workflows/deploy.yml   # CI/CD: Rust → wasm-pack → Vite → Pages
index.html
package.json · tsconfig.json · vite.config.ts
```

### Поток данных

```
text
  └─ tokenize()                → слова / знаки / эмодзи / \n
       └─ segment_tokens()     → предложения (BOS-паддинг)
            └─ train()         → contexts[N=3] → next-token weights
                 └─ generate(seed)
                      ├─ attention: суффиксное совпадение последних токенов
                      └─ sampling: weight ^ (1 / temperature)
```

---

## 2. Быстрый старт

```bash
# Rust + wasm target (нужен для сборки ядра)
rustup target add wasm32-unknown-unknown
cargo install wasm-pack

# Node 22+
npm install
npm run dev
```

Сборка:

```bash
npm run build      # Vite → dist/index.html (single-file)
npm run preview
```

Wasm-пакет:

```bash
wasm-pack build rust-core --target web --out-dir ../web/pkg --out-name liquid_ngram
```

---

## 3. Использование `rust-core` в другом проекте

Соберите пакет:

```bash
wasm-pack build rust-core --target web --out-dir ../web/pkg --out-name liquid_ngram
```

Подключение в TypeScript (Vite / webpack / любой современный bundler):

```ts
import init, { WasmNet } from "../web/pkg/liquid_ngram.js";

await init();

const net = new WasmNet();

net.train("Нейросеть учится прямо в браузере.");
const reply = net.generate("привет", 20, 0.9);

const stats = net.getStats() as {
  neurons: number;
  synapses: number;
  tokens: number;
  contexts: number;
  steps: number;
};

const json = net.exportWeights();
net.importWeights(json);
```

### API

| Метод | Тип | Описание |
| --- | --- | --- |
| `new WasmNet()` | конструктор | Создаёт модель с `contextSize = 3` |
| `train(text)` | `(string) => Stats` | Обучает модель и возвращает статистику |
| `generate(seed, maxTokens, temperature)` | `(string, number, number) => string` | Генерация с температурой |
| `getStats()` | `() => Stats` | Нейроны, синапсы, токены, контексты, шаги |
| `exportWeights()` | `() => string` | JSON со словарём и рёбрами |
| `importWeights(json)` | `(string) => Stats` | Импорт весов |
| `tokenize(text)` | `(string) => string[]` | Токенизация |
| `setSeed(seed)` | `(number) => void` | Детерминированный RNG |
| `version()` | `() => string` | Версия пакета |

> `serde-wasm-bindgen` передаёт структуры напрямую между Rust и JavaScript
> без промежуточной сериализации в строки.

---

## 4. Подключение `liquid-glass.css`

UI-кит не зависит от React и Tailwind:

```ts
import "./styles/tokens.css";
import "./styles/liquid-glass.css";
```

```html
<div class="glass rounded-[28px] p-5">
  <button class="btn btn-primary press">Обучить</button>
  <input class="glass-input px-4 py-3" placeholder="Текст…" />
  <input type="range" class="range-glass" style="--range-fill: 55%" />
</div>
```

### Классы

| Класс | Назначение |
| --- | --- |
| `.glass` | Многослойное матовое стекло + блик сверху/слева |
| `.glass--soft` / `.glass--deep` | Мягкая и тёмная вариации поверхности |
| `.edge-shine` | Движущаяся тонкая кромка |
| `.btn` + `.btn-primary` / `.btn-glass` / `.btn-ghost` | Кнопки, активное состояние `scale(0.97)` |
| `.btn-sm`, `.icon-btn`, `.send-btn` | Компактные и круглые контролы |
| `.glass-input`, `.glass-chip`, `.nav-link` | Поля, чипы, навигация |
| `.range-glass` | Ползунок; заполняется через `--range-fill` |
| `.label-xs`, `.mono`, `.text-silver` | Типографика |
| `.status-dot`, `.typing-dot` | Живые индикаторы |
| `.glass-scroll` | Тонкий скроллбар |
| `.ambient`, `.ambient__spot` | Живой монохромный фон |
| `.memory-drawer`, `.memory-backdrop` | Адаптивная шторка (mobile sheet / desktop panel) |
| `.press` | Универсальная микро-анимация нажатия |

### Токены

```css
--graphite-900: #0D0E10;
--silver-100: #F5F7F9;
--glass-blur: 28px;
--glass-saturate: 140%;
--glass-highlight: rgba(255, 255, 255, 0.28);
--glass-inner: rgba(255, 255, 255, 0.05);
--radius-lg: 28px;
--ease-glass: cubic-bezier(0.22, 1, 0.36, 1);
```

---

## 5. Память и формат весов

`src/storage/indexed-db.ts` умеет:

- `init()` — открыть/создать базу `liquid-glass-ngram`;
- `saveModel(record)` / `loadModel(id)` / `listModels()` / `deleteModel(id)`;
- `downloadJson(filename, payload)` — экспорт `.json`;
- `readJsonFile(file)` — импорт `.json`.

Формат весов:

```json
{
  "format": "ngram-selflearning",
  "version": 1,
  "contextSize": 3,
  "vocab": { "Нейросеть": 2, "браузере": 1 },
  "edges": [
    { "context": ["‹start›", "‹start›", "‹start›"], "next": "Нейросеть", "weight": 2 }
  ],
  "totalTokens": 48,
  "steps": 3
}
```

---

## 6. CI/CD

`.github/workflows/deploy.yml` при пуше в `main`:

1. устанавливает stable Rust и `wasm32-unknown-unknown`;
2. ставит `wasm-pack`;
3. собирает `rust-core` → WebAssembly;
4. ставит Node.js 22 и зависимости;
5. собирает сайт через Vite;
6. публикует `dist` на GitHub Pages.

В репозитории включите **Settings → Pages → Build and deployment → GitHub Actions**.

---

## 7. Лицензия

MIT © ngram/wasm
