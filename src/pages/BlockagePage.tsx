import { Wrench } from 'lucide-react';
import type { DrainSection, SystemSettings } from '../types/drainsentry';
import {
  conditionLabel,
  conditionTextClass,
  formatTime,
} from '../components/StatusText';

interface BlockagePageProps {
  drains: DrainSection[];
  settings: SystemSettings;
  onSelectDrain: (drainId: string) => void;
  onCreateTask: (drainId: string, title: string, description: string) => void;
}

export function BlockagePage({
  drains,
  settings,
  onSelectDrain,
  onCreateTask,
}: BlockagePageProps) {
  const suspected = drains.filter((d) => d.suspectedBlockage);
  const flaggedOrWarning = drains.filter(
    (d) => !d.suspectedBlockage && (d.condition !== 'GREEN' || d.blockageReasons.length > 0)
  );
  const normal = drains.filter(
    (d) => !d.suspectedBlockage && d.condition === 'GREEN' && d.blockageReasons.length === 0
  );

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Blockage Detection Engine
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          A sensor cannot prove physical debris directly. Combined rules flag suspected blockages requiring safe visual inspection.
        </p>
      </div>

      {/* Active Rule Threshold Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Active Illustrative Detection Thresholds (Configurable in Settings)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Warning Level</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              ≥ {settings.warningWaterLevelPct}%
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Critical Level</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              ≥ {settings.criticalWaterLevelPct}%
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Low Flow</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              ≤ {settings.lowFlowThresholdLpm} L/min
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Heavy Rainfall</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              ≥ {settings.heavyRainfallPct}%
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Rising Level Trigger</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              +{settings.risingLevelDeltaPct}% delta
            </span>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
          Note: Thresholds are illustrative for prototype demonstration only. Real-world deployments require site calibration and field validation.
        </p>
      </section>

      {/* Suspected Blockages */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Suspected Blockages Requiring Inspection ({suspected.length})
        </h2>
        {suspected.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-sm text-slate-600 dark:text-slate-400">
            No suspected blockages are currently flagged. Trigger the Possible Blockage scenario on the Dashboard to observe rule-based detection.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {suspected.map((d) => (
              <div
                key={d.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectDrain(d.id)}
                      className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 hover:underline text-left cursor-pointer"
                    >
                      {d.id} · {d.name}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {d.zone} · Confidence: {d.blockageConfidence} · Updated {formatTime(d.lastUpdated)}
                    </p>
                  </div>
                  <span className={`text-xs shrink-0 ${conditionTextClass(d.condition)}`}>
                    {conditionLabel(d.condition)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Water Level</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {d.waterLevel.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Water Flow</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {d.waterFlow.toFixed(1)} L/min
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Rainfall</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {d.rainfall.toFixed(0)}% ({d.rainfallStatus})
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Triggered Rules:
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {d.blockageReasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectDrain(d.id)}
                    className="text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    View telemetry history
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTask(
                        d.id,
                        `Inspect suspected blockage at ${d.id}`,
                        d.blockageSummary
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Schedule Inspection
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Other Sections */}
      {flaggedOrWarning.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Elevated / Sensor Warning Sections ({flaggedOrWarning.length})
          </h2>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
            {flaggedOrWarning.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDrain(d.id)}
                className="w-full text-left p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {d.id} · {d.name}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {d.blockageSummary}
                  </p>
                </div>
                <span className={`text-xs ${conditionTextClass(d.condition)}`}>
                  {conditionLabel(d.condition)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Normal Operating Sections ({normal.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {normal.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDrain(d.id)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
            >
              <div className="flex justify-between text-xs">
                <span className="font-mono text-slate-500 dark:text-slate-400">{d.id}</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Normal</span>
              </div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1 truncate">
                {d.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-1">
                Level {d.waterLevel.toFixed(0)}% · Flow {d.waterFlow.toFixed(1)} L/m
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
