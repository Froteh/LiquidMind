import type { ReactElement } from "react";
import {
  BracesIcon,
  CpuIcon,
  LayersIcon,
  ZapIcon,
  type IconProps,
} from "./icons";

interface ArchitectureItem {
  path: string;
  note: string;
}

interface ArchitectureGroup {
  label: string;
  icon: (props: IconProps) => ReactElement;
  items: ArchitectureItem[];
}

const GROUPS: ArchitectureGroup[] = [
  {
    label: "Rust core · Wasm",
    icon: CpuIcon,
    items: [
      { path: "rust-core/Cargo.toml", note: "crate-type cdylib + rlib, wasm-bindgen, serde" },
      { path: "rust-core/src/tokenizer.rs", note: "слова, пунктуация, эмодзи, сохранение регистра" },
      { path: "rust-core/src/model.rs", note: "N-граммная матрица, внимание, температура" },
      { path: "rust-core/src/lib.rs", note: "экспорт SelfLearningNet через #[wasm_bindgen]" },
    ],
  },
  {
    label: "Liquid Glass UI kit",
    icon: LayersIcon,
    items: [
      { path: "src/styles/tokens.css", note: "графит, серебро, радиусы, типографика" },
      { path: "src/styles/liquid-glass.css", note: "матовое стекло, блики, физика нажатия" },
    ],
  },
  {
    label: "TypeScript runtime",
    icon: BracesIcon,
    items: [
      { path: "src/engine/SelfLearningNet.ts", note: "миррор ядра: train, generate, export/import" },
      { path: "src/storage/indexed-db.ts", note: "асинхронное хранилище весов и .json" },
      { path: "src/ui/ChatComponent.ts", note: "логика чата и seed для генерации" },
      { path: "src/ui/MemoryDrawer.ts", note: "метрики, матрица и статусы памяти" },
    ],
  },
  {
    label: "Entry · build · CI · docs",
    icon: ZapIcon,
    items: [
      { path: "src/main.ts · index.html", note: "асинхронный старт движка и связка UI" },
      { path: "package.json · tsconfig.json · vite.config.ts", note: "современная сборка на Vite" },
      { path: ".github/workflows/deploy.yml", note: "CI/CD: Rust → wasm-pack → Vite → Pages" },
      { path: "README.md", note: "архитектура и подключение rust-core / liquid-glass.css" },
    ],
  },
];

export function Architecture() {
  return (
    <section id="architecture" className="relative mt-24 scroll-mt-28">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label-xs">Архитектура</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white/95 sm:text-3xl">
            Каждый слой — отдельный пакет
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          Движок и UI-кит можно переиспользовать независимо друг от друга.
        </p>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {GROUPS.map((group) => {
          const GroupIcon = group.icon;

          return (
            <div key={group.label} className="glass glass--soft rounded-[24px] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-white/60">
                    <GroupIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="label-xs">{group.label}</span>
                </div>
                <span className="mono text-[10px] text-white/25">
                  {group.items.length} файлов
                </span>
              </div>

              <ul className="mt-3 divide-y divide-white/[0.06]">
                {group.items.map((item) => (
                  <li key={item.path} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="mono break-words text-[11px] text-white/75 sm:text-xs">
                      {item.path}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/40">{item.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-white/30">
        Стенд демонстрирует UI и память: ядро продублировано в TypeScript, чтобы страница
        работала без компиляции Wasm. Канонический Rust-источник — в{" "}
        <span className="mono text-white/45">rust-core/</span>, сборка — через{" "}
        <span className="mono text-white/45">wasm-pack</span>.
      </p>
    </section>
  );
}
