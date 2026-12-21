import { useEffect, useState } from 'react';
import { X, Wrench } from 'lucide-react';
import { api } from '../lib/api';
import type { DrainDetailPayload } from '../types/drainsentry';
import { WaterLevelVsFlowChart } from './Charts';
import {
  conditionLabel,
  conditionTextClass,
  formatDateTime,
  formatTime,
  riskTextClass,
  sensorHealthTextClass,
  severityTextClass,
} from './StatusText';

interface DrainDetailDrawerProps {
  drainId: string | null;
  dark: boolean;
  onClose: () => void;
  onCreateTask: (drainId: string, title: string, description: string) => void;
}

export function DrainDetailDrawer({
  drainId,
  dark,
  onClose,
  onCreateTask,
}: DrainDetailDrawerProps) {
  const [detail, setDetail] = useState<DrainDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!drainId) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getDrainDetail(drainId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load drain details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [drainId]);

  if (!drainId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
      <div
        className="w-full max-w-2xl h-full overflow-y-auto bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="Drain section details"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {detail ? `${detail.drain.id} · ${detail.drain.name}` : `Inspecting ${drainId}`}
            </h2>
            {detail && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {detail.drain.zone} · Device {detail.drain.deviceId} ·{' '}
                {detail.drain.dataSource === 'simulation' ? 'Simulated telemetry' : 'Hardware telemetry'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close detail panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {loading && (
            <div className="space-y-4">
              <div className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-56 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            </div>
          )}

          {error && (
            <div className="p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {detail && !loading && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Water Level</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {detail.drain.waterLevel.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Water Flow</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {detail.drain.waterFlow.toFixed(1)} L/m
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Rainfall</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {detail.drain.rainfall.toFixed(0)}%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {detail.drain.rainfallStatus}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Condition</div>
                  <div className={`text-base mt-1 ${conditionTextClass(detail.drain.condition)}`}>
                    {conditionLabel(detail.drain.condition)}
                  </div>
                  <div className={`text-xs ${sensorHealthTextClass(detail.health.status)}`}>
                    Sensor {detail.health.status}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Blockage & Flood Risk Assessment
                  </h3>
                  <span className={`text-xs ${riskTextClass(detail.drain.floodRiskLevel)}`}>
                    {detail.drain.floodRiskLevel} (Index {detail.drain.floodRiskScore}/100)
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {detail.drain.blockageSummary}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {detail.drain.floodRiskExplanation}
                </p>
                {detail.drain.blockageReasons.length > 0 && (
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {detail.drain.blockageReasons.map((reason, i) => (
                      <li key={i}>{reason}</li>
                    ))}
                  </ul>
                )}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Suggested action: {detail.drain.suggestedAction}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTask(
                        detail.drain.id,
                        detail.drain.suspectedBlockage
                          ? `Inspect suspected blockage at ${detail.drain.id}`
                          : `Routine inspection at ${detail.drain.id}`,
                        detail.drain.blockageSummary
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Create Maintenance Task
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recent Water Level vs Flow History
                </h3>
                <WaterLevelVsFlowChart
                  labels={detail.readings
                    .filter((r) => r.isValid)
                    .map((r) => formatTime(r.recordedAt))}
                  levelData={detail.readings.filter((r) => r.isValid).map((r) => r.waterLevel)}
                  flowData={detail.readings.filter((r) => r.isValid).map((r) => r.waterFlow)}
                  dark={dark}
                  height={230}
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Sensor Health Diagnostics
                </h3>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Status</div>
                    <div className={sensorHealthTextClass(detail.health.status)}>
                      {detail.health.status}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Invalid Samples</div>
                    <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {detail.health.invalidReadingsCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Stalled Streak</div>
                    <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {detail.health.constantReadingsCount}
                    </div>
                  </div>
                </div>
                {detail.health.issues.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 pt-1">
                    {detail.health.issues.join(' ')} — {detail.health.recommendedCheck}
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Demo coordinates: {detail.drain.lat.toFixed(4)}, {detail.drain.lng.toFixed(4)} ·
                  Last reading: {formatDateTime(detail.drain.lastUpdated)}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Section Alerts ({detail.alerts.length})
                </h3>
                {detail.alerts.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No alerts recorded for this section.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {detail.alerts.slice(0, 6).map((alert) => (
                      <div key={alert.id} className="py-2.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {alert.title}
                          </span>
                          <span className={`text-xs ${severityTextClass(alert.severity)}`}>
                            {alert.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {alert.explanation}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-500 mt-0.5">
                          {formatDateTime(alert.createdAt)} · {alert.status}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
