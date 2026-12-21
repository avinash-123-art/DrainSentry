import { LevelFlowScatterChart } from '../components/Charts';
import type { DrainSection } from '../types/drainsentry';
import { riskTextClass } from '../components/StatusText';

interface FloodRiskPageProps {
  drains: DrainSection[];
  dark: boolean;
  onSelectDrain: (drainId: string) => void;
}

export function FloodRiskPage({ drains, dark, onSelectDrain }: FloodRiskPageProps) {
  const ranked = [...drains].sort((a, b) => b.floodRiskScore - a.floodRiskScore);

  const counts = {
    critical: ranked.filter((d) => d.floodRiskLevel === 'Critical Risk').length,
    high: ranked.filter((d) => d.floodRiskLevel === 'High Risk').length,
    moderate: ranked.filter((d) => d.floodRiskLevel === 'Moderate Risk').length,
    low: ranked.filter((d) => d.floodRiskLevel === 'Low Risk').length,
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Flood Risk Assessment
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Relative risk estimates combining current water level, rise rate, outflow, rainfall intensity, and suspected blockage status. Does not predict actual flooding with certainty.
        </p>
      </div>

      {/* Distribution Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Critical Risk</div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-red-700 dark:text-red-400 mt-1">
            {counts.critical}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">High Risk</div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-orange-700 dark:text-orange-400 mt-1">
            {counts.high}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Moderate Risk</div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-amber-700 dark:text-amber-400 mt-1">
            {counts.moderate}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Low Risk</div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
            {counts.low}
          </div>
        </div>
      </section>

      {/* Scatter Correlation Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Water Level vs Outflow Correlation
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Sections toward the bottom-right (high water level, low flow) represent elevated restriction and overflow risk.
        </p>
        <LevelFlowScatterChart
          points={ranked.map((d) => ({
            x: d.waterLevel,
            y: d.waterFlow,
            label: `${d.id} (${d.name})`,
            condition: d.condition,
          }))}
          dark={dark}
          height={260}
        />
      </section>

      {/* Explanation Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Risk Explanations & Inspection Priority
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Priority</th>
                <th className="py-3 px-4 font-medium">Drain Section</th>
                <th className="py-3 px-4 font-medium">Risk Tier</th>
                <th className="py-3 px-4 font-medium text-right">Illustrative Index</th>
                <th className="py-3 px-4 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ranked.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => onSelectDrain(d.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    #{d.inspectionPriority}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {d.id} · {d.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      L {d.waterLevel.toFixed(0)}% · F {d.waterFlow.toFixed(1)} L/m · Rain {d.rainfall.toFixed(0)}%
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-xs whitespace-nowrap ${riskTextClass(d.floodRiskLevel)}`}>
                    {d.floodRiskLevel}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {d.floodRiskScore} / 100
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 min-w-[260px]">
                    {d.floodRiskExplanation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
