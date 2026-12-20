import type { ModelStats } from "../engine/SelfLearningNet";
import { formatCompact } from "./MemoryDrawer";
import { ArrowUpIcon, BracesIcon } from "./icons";

interface HeroProps {
  stats: ModelStats;
  ready: boolean;
}

export function Hero({ stats, ready }: HeroProps) {
  const metrics = [
    { label: "Нейроны", value: stats.neurons },
    { label: "Синапсы", value: stats.synapses },
    { label: "Токены", value: stats.tokens },
  ];

  return (
    <section id="top" className="relative scroll-mt-28 pt-28 sm:pt-36">
      <div className="mx-auto max-w-4xl text-center">
        <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/55 sm:text-[11px]">
          <span className="status-dot" style={{ width: 5, height: 5 }} />
          самообучающаяся модель
        </span>

        <h1 className="mt-6 text-balance text-[clamp(2.15rem,7.4vw,4.8rem)] font-semibold leading-[0.94] tracking-[-0.045em]">
          <span className="text-white/95">Языковая модель,</span>
          <br />
          <span className="text-silver">живущая в браузере</span>
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-lg">
          Rust-ядро на WebAssembly, TypeScript-интерфейс и память в IndexedDB. Модель
          учится на вашей переписке и отвечает без серверов, API и облаков.
        </p>

        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a href="#demo" className="btn btn-primary press">
            Обучить модель
            <ArrowUpIcon className="h-4 w-4 rotate-180" />
          </a>
          <a href="#architecture" className="btn btn-glass press">
            <BracesIcon className="h-4 w-4" />
            Архитектура
          </a>
        </div>
      </div>

      <div className="mx-auto mt-12 grid max-w-2xl grid-cols-3 gap-2 sm:gap-3">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="glass glass--soft rounded-2xl px-3 py-3 text-center sm:px-4 sm:py-4"
          >
            <div className="mono text-lg font-semibold tabular-nums text-white/95 sm:text-2xl">
              {formatCompact(metric.value)}
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-white/40 sm:text-[11px]">
              {metric.label}
            </div>
          </div>
        ))}
      </div>

      <p className="mx-auto mt-4 max-w-md text-center text-[11px] leading-relaxed text-white/30">
        {ready
          ? "Движок активен · данные не покидают устройство"
          : "Инициализация локального ядра…"}
      </p>
    </section>
  );
}
