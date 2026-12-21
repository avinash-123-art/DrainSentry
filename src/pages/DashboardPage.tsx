import { ArrowRight, CheckCheck } from 'lucide-react';
import {
  SCENARIO_META,
  type AppPage,
  type DashboardPayload,
  type ScenarioKey,
} from '../types/drainsentry';
import { RainfallHistoryChart, WaterLevelVsFlowChart } from '../components/Charts';
import { DrainMap } from '../components/DrainMap';
import {
  conditionBarClass,
  conditionLabel,
  conditionTextClass,
  formatTime,
  relativeMinutes,
  riskTextClass,
  severityTextClass,
} from '../components/StatusText';

interface DashboardPageProps {
  data: DashboardPayload;
  dark: boolean;
  busyScenario: boolean;
  onTriggerScenario: (scenario: ScenarioKey) => void;
  onSelectDrain: (drainId: string) => void;
  onMarkAlertRead: (alertId: string) => void;
  onNavigate: (page: AppPage) => void;
}

const SCENARIO_ORDER: ScenarioKey[] = [
  'normal',
  'heavy_rainfall',
  'possible_blockage',
  'critical_water_level',
  'sensor_failure',
  'maintenance_completed',
];

export function DashboardPage({
  data,
  dark,
  busyScenario,
  onTriggerScenario,
  onSelectDrain,
  onMarkAlertRead,
  onNavigate,
}: DashboardPageProps) {
  const { summary, drains, recentAlerts, priorityList, networkSeries, settings } = data;

  const kpis = [
    { label: 'Total Drain Sections', value: summary.totalDrains, tone: 'text-slate-900 dark:text-slate-100', sub: `${summary.sensorsOnline} sensors online` },
    { label: 'Normal Sections', value: summary.normalSections, tone: 'text-emerald-700 dark:text-emerald-400', sub: 'Unobstructed flow' },
    { label: 'Warning Sections', value: summary.warningSections, tone: 'text-amber-700 dark:text-amber-400', sub: 'Monitor closely' },
    { label: 'Critical Sections', value: summary.criticalSections, tone: 'text-red-700 dark:text-red-400', sub: 'High priority check' },
    { label: 'Suspected Blockages', value: summary.suspectedBlockages, tone: 'text-orange-700 dark:text-orange-400', sub: 'Inspection required' },
    { label: 'Active Alerts', value: summary.activeAlerts, tone: 'text-[#0F4C81] dark:text-sky-400', sub: `${summary.unreadAlerts} unread` },
  ];

  return (
    <div className="space-y-6">
      {/* Operating Mode & Data Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Drainage Operations Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {settings.operatingMode === 'simulation'
              ? 'Simulation mode active · All readings, alerts, and map coordinates are illustrative demonstration data.'
              : 'ESP32 hardware mode active · Displaying live incoming readings posted to /api/sensor-data.'}
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          Open tasks: {summary.openMaintenanceTasks} · Thresholds are illustrative
        </div>
      </div>

      {/* 6 Summary Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`font-mono tabular-nums text-3xl font-semibold mt-2 ${kpi.tone}`}>
              {kpi.value}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Interactive Simulator Scenario Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Demonstration Scenarios (Simulated)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Active scenario: {SCENARIO_META[settings.activeGlobalScenario].label}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {SCENARIO_ORDER.map((key) => {
            const active =
              settings.operatingMode === 'simulation' && settings.activeGlobalScenario === key;
            return (
              <button
                key={key}
                type="button"
                disabled={busyScenario}
                onClick={() => onTriggerScenario(key)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors text-left cursor-pointer disabled:opacity-60 whitespace-nowrap truncate ${
                  active
                    ? 'bg-[#0F4C81] border-[#0F4C81] text-white dark:bg-sky-600 dark:border-sky-500'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
                title={SCENARIO_META[key].description}
              >
                {SCENARIO_META[key].label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Primary Charts + Map Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Network Water Level vs Flow
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Average across {summary.totalDrains} monitored sections over recent samples
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analytics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <WaterLevelVsFlowChart
            labels={networkSeries.labels}
            levelData={networkSeries.avgWaterLevel}
            flowData={networkSeries.avgWaterFlow}
            dark={dark}
            height={250}
          />
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Average Rainfall Intensity (%)
            </h3>
            <RainfallHistoryChart
              labels={networkSeries.labels}
              rainfallData={networkSeries.avgRainfall}
              dark={dark}
              height={160}
            />
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Drain Network Map
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Demonstration coordinates · Green Normal · Amber Warning · Red Critical
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Map
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[360px]">
            <DrainMap drains={drains} height={410} onSelectDrain={onSelectDrain} />
          </div>
        </div>
      </section>

      {/* Maintenance Priority & Active Alerts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Inspection Priority Ranking
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ranked by estimated flood risk index and suspected blockage status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('flood_risk')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Risk Matrix
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Rank</th>
                  <th className="py-2 px-3 font-medium">Drain Section</th>
                  <th className="py-2 px-3 font-medium">Risk Estimate</th>
                  <th className="py-2 px-3 font-medium text-right">Level</th>
                  <th className="py-2 px-3 font-medium text-right">Flow</th>
                  <th className="py-2 pl-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {priorityList.slice(0, 6).map((drain) => (
                  <tr
                    key={drain.id}
                    onClick={() => onSelectDrain(drain.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {drain.inspectionPriority}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {drain.id} · {drain.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                        {drain.suspectedBlockage
                          ? 'Suspected blockage — inspection required'
                          : drain.zone}
                      </div>
                    </td>
                    <td className={`py-2.5 px-3 text-xs whitespace-nowrap ${riskTextClass(drain.floodRiskLevel)}`}>
                      {drain.floodRiskLevel}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100">
                      {drain.waterLevel.toFixed(0)}%
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {drain.waterFlow.toFixed(1)}
                    </td>
                    <td className={`py-2.5 pl-3 text-xs whitespace-nowrap ${conditionTextClass(drain.condition)}`}>
                      {conditionLabel(drain.condition)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Alerts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                In-app notifications active (Email/SMS optional future integration)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Alerts
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentAlerts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No active alerts in the network.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentAlerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectDrain(alert.drainId)}
                        className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:underline text-left cursor-pointer"
                      >
                        {alert.title}
                      </button>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {alert.drainId} ·{' '}
                        <span className={severityTextClass(alert.severity)}>{alert.severity}</span>{' '}
                        · {relativeMinutes(alert.createdAt)}
                      </div>
                    </div>
                    {!alert.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkAlertRead(alert.id)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                        title="Mark as read"
                      >
                        <CheckCheck className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                    {alert.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Live Drain Network Cards Snapshot */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Live Drain Monitoring Snapshot
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('monitoring')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All 10 Sections
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {drains.slice(0, 5).map((drain) => (
            <button
              key={drain.id}
              type="button"
              onClick={() => onSelectDrain(drain.id)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {drain.id}
                </span>
                <span className={`text-xs ${conditionTextClass(drain.condition)}`}>
                  {conditionLabel(drain.condition)}
                </span>
              </div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1 truncate">
                {drain.name}
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Water Level</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {drain.waterLevel.toFixed(0)}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${conditionBarClass(drain.condition)}`}
                    style={{ width: `${Math.min(100, Math.max(0, drain.waterLevel))}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs pt-1 text-slate-500 dark:text-slate-400">
                  <span>Flow {drain.waterFlow.toFixed(1)} L/m</span>
                  <span>Rain {drain.rainfallStatus}</span>
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                  {formatTime(drain.lastUpdated)}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
