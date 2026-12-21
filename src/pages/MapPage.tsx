import { useMemo, useState } from 'react';
import { DrainMap } from '../components/DrainMap';
import type { DrainSection } from '../types/drainsentry';
import {
  conditionLabel,
  conditionTextClass,
  riskTextClass,
} from '../components/StatusText';

interface MapPageProps {
  drains: DrainSection[];
  onSelectDrain: (drainId: string) => void;
}

export function MapPage({ drains, onSelectDrain }: MapPageProps) {
  const [filter, setFilter] = useState<'ALL' | 'GREEN' | 'YELLOW' | 'RED'>('ALL');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === 'ALL' ? drains : drains.filter((d) => d.condition === filter)),
    [drains, filter]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Drain Network Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Interactive Leaflet.js map showing illustrative demonstration coordinates (not fabricated live municipal sensors).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {(['ALL', 'GREEN', 'YELLOW', 'RED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === status
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {status === 'ALL' ? `All (${drains.length})` : conditionLabel(status)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Marker legend: Green (Normal) · Amber (Warning) · Red (Critical)</span>
            <span className="font-mono">Demo grid · Bengaluru illustrative bounds</span>
          </div>
          <DrainMap
            drains={visible}
            height={540}
            selectedDrainId={focusedId}
            onSelectDrain={onSelectDrain}
          />
        </div>

        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col max-h-[600px]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Mapped Drain Sections ({visible.length})
          </h2>
          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
            {visible.map((drain) => (
              <div
                key={drain.id}
                className={`py-3 transition-colors ${
                  focusedId === drain.id ? 'bg-slate-50 dark:bg-slate-800/50 -mx-2 px-2 rounded-lg' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusedId(drain.id)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {drain.id} · {drain.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      {drain.lat.toFixed(4)}, {drain.lng.toFixed(4)}
                    </div>
                  </button>
                  <span className={`text-xs shrink-0 ${conditionTextClass(drain.condition)}`}>
                    {conditionLabel(drain.condition)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5 text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    L {drain.waterLevel.toFixed(0)}% · F {drain.waterFlow.toFixed(1)} L/m
                  </span>
                  <span className={riskTextClass(drain.floodRiskLevel)}>
                    {drain.floodRiskLevel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDrain(drain.id)}
                  className="mt-1.5 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Open full details
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
