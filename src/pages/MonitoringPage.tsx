import { useMemo, useState } from 'react';
import { LayoutGrid, List, Search } from 'lucide-react';
import type { DrainSection } from '../types/drainsentry';
import {
  conditionBarClass,
  conditionLabel,
  conditionTextClass,
  formatTime,
  riskTextClass,
  sensorHealthTextClass,
} from '../components/StatusText';

interface MonitoringPageProps {
  drains: DrainSection[];
  onSelectDrain: (drainId: string) => void;
}

export function MonitoringPage({ drains, onSelectDrain }: MonitoringPageProps) {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | 'GREEN' | 'YELLOW' | 'RED'>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');

  const zones = useMemo(
    () => ['ALL', ...Array.from(new Set(drains.map((d) => d.zone)))],
    [drains]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drains.filter((d) => {
      if (conditionFilter !== 'ALL' && d.condition !== conditionFilter) return false;
      if (zoneFilter !== 'ALL' && d.zone !== zoneFilter) return false;
      if (
        q &&
        !d.id.toLowerCase().includes(q) &&
        !d.name.toLowerCase().includes(q) &&
        !d.zone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [drains, search, conditionFilter, zoneFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Drain Monitoring
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect live levels, flow rates, rainfall status, sensor health, and suspected blockage flags across all {drains.length} sections.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'cards'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by drain ID, name, or zone..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/30 dark:focus:ring-sky-500/30"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {(['ALL', 'GREEN', 'YELLOW', 'RED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setConditionFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                conditionFilter === status
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status === 'ALL' ? 'All' : conditionLabel(status)}
            </button>
          ))}
        </div>

        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z === 'ALL' ? 'All Zones' : z}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No drain sections match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setConditionFilter('ALL');
              setZoneFilter('ALL');
            }}
            className="mt-3 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Drain Section</th>
                  <th className="py-3 px-4 font-medium text-right">Water Level</th>
                  <th className="py-3 px-4 font-medium text-right">Flow (L/min)</th>
                  <th className="py-3 px-4 font-medium">Rainfall</th>
                  <th className="py-3 px-4 font-medium">Condition</th>
                  <th className="py-3 px-4 font-medium">Blockage Check</th>
                  <th className="py-3 px-4 font-medium">Flood Risk</th>
                  <th className="py-3 px-4 font-medium">Sensor</th>
                  <th className="py-3 px-4 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((d) => (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDrain(d.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 mr-2">
                          {d.id}
                        </span>
                        {d.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {d.zone} · {d.dataSource === 'simulation' ? 'Simulated' : 'Hardware'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {d.waterLevel.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {d.waterFlow.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {d.rainfallStatus} ({d.rainfall.toFixed(0)}%)
                    </td>
                    <td className={`py-3 px-4 text-xs whitespace-nowrap ${conditionTextClass(d.condition)}`}>
                      {conditionLabel(d.condition)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {d.suspectedBlockage ? (
                        <span className="text-orange-700 dark:text-orange-400 font-medium">
                          Suspected ({d.blockageConfidence})
                        </span>
                      ) : (
                        'None flagged'
                      )}
                    </td>
                    <td className={`py-3 px-4 text-xs whitespace-nowrap ${riskTextClass(d.floodRiskLevel)}`}>
                      {d.floodRiskLevel}
                    </td>
                    <td className={`py-3 px-4 text-xs whitespace-nowrap ${sensorHealthTextClass(d.connectionStatus)}`}>
                      {d.connectionStatus}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatTime(d.lastUpdated)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDrain(d.id)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {d.id} · {d.zone}
                  </div>
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                    {d.name}
                  </div>
                </div>
                <span className={`text-xs shrink-0 ${conditionTextClass(d.condition)}`}>
                  {conditionLabel(d.condition)}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Water Level</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {d.waterLevel.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${conditionBarClass(d.condition)}`}
                    style={{ width: `${Math.min(100, Math.max(0, d.waterLevel))}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Flow</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {d.waterFlow.toFixed(1)} L/min
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Rainfall</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {d.rainfallStatus} ({d.rainfall.toFixed(0)}%)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Flood Risk</span>
                  <span className={riskTextClass(d.floodRiskLevel)}>{d.floodRiskLevel}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Sensor</span>
                  <span className={sensorHealthTextClass(d.connectionStatus)}>
                    {d.connectionStatus}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                <span>
                  {d.suspectedBlockage ? 'Suspected blockage' : 'Normal check'}
                </span>
                <span className="font-mono tabular-nums">{formatTime(d.lastUpdated)}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
