import { useEffect, useMemo, useRef } from "react";
import type { ModelStats } from "../engine/SelfLearningNet";
import { DEMO_CHIPS } from "../engine/demo-corpus";
import {
  buildStatTiles,
  buildWeightMatrix,
  formatNumber,
} from "../ui/MemoryDrawer";
import {
  DatabaseIcon,
  DownloadIcon,
  RefreshIcon,
  UploadIcon,
  XIcon,
} from "../ui/icons";

interface MemoryDrawerViewProps {
  open: boolean;
  stats: ModelStats;
  temperature: number;
  corpusText: string;
  storageLabel: string;
  onClose: () => void;
  onTemperatureChange: (value: number) => void;
  onCorpusTextChange: (value: string) => void;
  onTrainCorpus: (text: string) => void;
  onTrainConversation: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onReset: () => void;
}

export function MemoryDrawerView({
  open,
  stats,
  temperature,
  corpusText,
  storageLabel,
  onClose,
  onTemperatureChange,
  onCorpusTextChange,
  onTrainCorpus,
  onTrainConversation,
  onExport,
  onImportFile,
  onReset,
}: MemoryDrawerViewProps) {
  const sliderRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tiles = useMemo(() => buildStatTiles(stats), [stats]);
  const matrix = useMemo(() => buildWeightMatrix(stats.synapses, 6, 12), [stats.synapses]);

  useEffect(() => {
    const input = sliderRef.current;
    if (!input) return;
    const percent = ((temperature - 0.1) / (1.8 - 0.1)) * 100;
    input.style.setProperty("--range-fill", `${percent}%`);
  }, [temperature]);

  return (
    <aside className={`memory-drawer ${open ? "" : "is-closed"}`} aria-label="Память модели">
      <div className="glass edge-shine rounded-[28px] p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="label-xs">Memory</span>
              <span className="status-dot" style={{ width: 5, height: 5 }} />
            </div>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-white/95">
              Память модели
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-white/40">
              Веса хранятся локально в IndexedDB и переживают перезагрузку.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn desktop-hide"
            onClick={onClose}
            aria-label="Закрыть память"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="glass glass--soft rounded-[16px] px-3 py-2.5"
              title={tile.hint}
            >
              <div className="mono text-lg font-semibold tabular-nums text-white/95">
                {formatNumber(tile.value)}
              </div>
              <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">
                {tile.label}
              </div>
            </div>
          ))}
        </div>

        <div className="glass glass--soft mt-2 rounded-[16px] p-3">
          <div className="flex items-center justify-between">
            <span className="label-xs">Весовая матрица</span>
            <span className="mono text-[10px] text-white/25">N = 3</span>
          </div>
          <div className="mt-3 grid grid-cols-12 gap-1">
            {matrix.map((cell, index) => (
              <span
                key={index}
                className="aspect-square w-full rounded-[2px]"
                style={{
                  background: `rgba(255,255,255,${(0.06 + cell * 0.62).toFixed(3)})`,
                }}
              />
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-white/30">
            Плотность связей контекста и следующего токена. Обновляется при каждом обучении.
          </p>
        </div>

        <div className="mt-2 rounded-[16px] border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="flex items-center justify-between">
            <span className="label-xs">Температура</span>
            <span className="mono text-xs text-white/80">T = {temperature.toFixed(2)}</span>
          </div>
          <input
            ref={sliderRef}
            type="range"
            min={0.1}
            max={1.8}
            step={0.05}
            value={temperature}
            onChange={(event) => onTemperatureChange(Number(event.target.value))}
            className="range-glass mt-2"
            aria-label="Температура генерации"
          />
          <div className="mt-1 flex justify-between text-[10px] text-white/30">
            <span>точно</span>
            <span>смело</span>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="label-xs">Обучение</span>
            <span className="mono text-[10px] text-white/30">{formatNumber(stats.steps)} шагов</span>
          </div>
          <textarea
            value={corpusText}
            onChange={(event) => onCorpusTextChange(event.target.value)}
            rows={3}
            placeholder="Вставьте текст для массового обучения…"
            className="glass-input glass-scroll mt-2 resize-none px-3 py-2.5 text-[13px] leading-relaxed"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEMO_CHIPS.slice(0, 4).map((chip) => (
              <button
                key={chip}
                type="button"
                className="glass-chip press"
                onClick={() => onCorpusTextChange(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm press"
              onClick={() => onTrainCorpus(corpusText)}
              disabled={!corpusText.trim()}
            >
              Обучить корпус
            </button>
            <button
              type="button"
              className="btn btn-glass btn-sm press"
              onClick={onTrainConversation}
            >
              Обучить переписку
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-[16px] border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="flex items-center gap-2 text-[11px] text-white/50">
            <DatabaseIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{storageLabel}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-glass btn-sm press" onClick={onExport}>
              <DownloadIcon className="h-3.5 w-3.5" />
              Экспорт
            </button>
            <button
              type="button"
              className="btn btn-glass btn-sm press"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon className="h-3.5 w-3.5" />
              Импорт
            </button>
            <button type="button" className="btn btn-ghost btn-sm press" onClick={onReset}>
              <RefreshIcon className="h-3.5 w-3.5" />
              Сброс
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImportFile(file);
              event.target.value = "";
            }}
          />
        </div>
      </div>
    </aside>
  );
}
