import { SparkleIcon } from "./icons";

export function AmbientBackground() {
  return (
    <div className="ambient" aria-hidden="true">
      <div className="ambient__spot ambient__spot--a" />
      <div className="ambient__spot ambient__spot--b" />
      <div className="ambient__spot ambient__spot--c" />
      <div className="ambient__grid" />
      <div className="ambient__noise" />
    </div>
  );
}

export function TopBar({ status }: { status: string }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-5">
      <div className="glass edge-shine mx-auto flex max-w-[var(--content-max)] items-center justify-between gap-3 rounded-full py-2 pl-2 pr-2 sm:pl-3 sm:pr-3">
        <a href="#top" className="press flex items-center gap-2.5 rounded-full" aria-label="N-GRAM — наверх">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-white via-white/90 to-white/40 text-[13px] font-bold text-[#0b0c0e] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-8px_rgba(0,0,0,0.9)]">
            N
          </span>
          <span className="text-[13px] font-semibold tracking-tight text-white/90 sm:text-sm">
            ngram<span className="text-white/35">/wasm</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Основная навигация">
          <a className="nav-link" href="#demo">
            Демо
          </a>
          <a className="nav-link" href="#architecture">
            Архитектура
          </a>
          <a className="nav-link" href="#docs">
            README
          </a>
        </nav>

        <span className="glass-chip shrink-0">
          <span className="status-dot" style={{ width: 5, height: 5 }} />
          <span className="hidden sm:inline">{status}</span>
          <span className="sm:hidden">local</span>
        </span>
      </div>
    </header>
  );
}

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer id="docs" className="relative mt-20 scroll-mt-28 border-t border-white/[0.06] pt-10">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-white via-white/90 to-white/40 text-[13px] font-bold text-[#0b0c0e]">
              N
            </span>
            <span className="text-sm font-semibold tracking-tight text-white/90">ngram/wasm</span>
            <SparkleIcon className="h-3.5 w-3.5 text-white/30" />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/45">
            Самоуобучающаяся контекстная модель: Rust-ядро, WebAssembly-пакет,
            TypeScript UI-кит Liquid Glass и память в IndexedDB.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="glass-chip">Open-source</span>
            <span className="glass-chip">MIT</span>
            <span className="glass-chip">No servers</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm">
          <a className="text-white/50 transition-colors hover:text-white" href="#demo">
            Демо
          </a>
          <a className="text-white/50 transition-colors hover:text-white" href="#architecture">
            Архитектура
          </a>
          <a className="text-white/50 transition-colors hover:text-white" href="#top">
            Наверх
          </a>
          <a className="text-white/50 transition-colors hover:text-white" href="#docs">
            Документация
          </a>
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-[11px] text-white/35 sm:flex-row sm:items-center sm:justify-between">
        <span>© {year} ngram/wasm · монохромный Liquid Glass UI-кит</span>
        <span className="mono">Rust · WebAssembly · TypeScript · Vite</span>
      </div>
    </footer>
  );
}
