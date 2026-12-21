import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api } from '../lib/api';
import type { ReportsPayload } from '../types/drainsentry';
import { formatDateTime, severityTextClass } from '../components/StatusText';

export function ReportsPage() {
  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getReports()
      .then((res) => setReport(res))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !report) {
    return (
      <div className="space-y-4">
        <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
        <div className="h-52 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  const exports: Array<{
    label: string;
    type: 'readings' | 'drains' | 'alerts' | 'maintenance';
  }> = [
    { label: 'Export Sensor Readings CSV', type: 'readings' },
    { label: 'Export Drain Snapshot CSV', type: 'drains' },
    { label: 'Export Alerts CSV', type: 'alerts' },
    { label: 'Export Maintenance History CSV', type: 'maintenance' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Monitoring & Maintenance Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Generated {formatDateTime(report.generatedAt)} · Source:{' '}
            {report.operatingMode === 'simulation' ? 'Simulation Mode (Illustrative)' : 'Hardware Mode'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer print:hidden"
        >
          <Printer className="w-4 h-4" />
          Print Summary
        </button>
      </div>

      {/* CSV Downloads */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 print:hidden">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          CSV Data Exports
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {exports.map((ex) => (
            <button
              key={ex.type}
              type="button"
              onClick={() => api.downloadCsv(ex.type)}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {ex.label}
            </button>
          ))}
        </div>
      </section>

      {/* Daily & Weekly Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily Monitoring Summary (Last 24h)
          </h2>
          <dl className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Readings Logged</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.readingsCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Average Water Level</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.avgWaterLevel}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Peak Water Level</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.peakWaterLevel}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Average Flow</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.avgWaterFlow} L/min
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Average Rainfall</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.avgRainfall}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Alerts Generated</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.dailySummary.alertsGenerated}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Weekly Network Summary
          </h2>
          <dl className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Total Stored Readings</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.weeklySummary.totalReadings}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Sections Monitored</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                {report.weeklySummary.drainsMonitored}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Critical Alerts</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-red-700 dark:text-red-400">
                {report.weeklySummary.criticalAlerts}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Warning Alerts</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-amber-700 dark:text-amber-400">
                {report.weeklySummary.warningAlerts}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Completed Tasks</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                {report.weeklySummary.completedTasks}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Verified Improvements</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                {report.weeklySummary.verifiedImprovements}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Suspected Blockage Report */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Suspected Blockage Report ({report.suspectedBlockages.length})
        </h2>
        {report.suspectedBlockages.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No active suspected blockages in the current snapshot.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.suspectedBlockages.map((d) => (
              <li key={d.id} className="py-2.5 text-sm">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {d.id} · {d.name}
                </span>{' '}
                <span className="font-mono text-xs text-slate-500">
                  (Level {d.waterLevel.toFixed(1)}%, Flow {d.waterFlow.toFixed(1)} L/min)
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {d.blockageSummary}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Critical Alerts Report */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Critical Alert Report ({report.criticalAlerts.length})
        </h2>
        {report.criticalAlerts.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No critical alerts logged.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.criticalAlerts.map((a) => (
              <li key={a.id} className="py-2.5 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {a.title} ({a.drainId})
                  </span>
                  <span className={`text-xs ${severityTextClass(a.severity)}`}>
                    {formatDateTime(a.createdAt)} · {a.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{a.explanation}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
