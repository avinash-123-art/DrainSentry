import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { DashboardPayload, DrainSection, SensorReading } from '../types/drainsentry';
import {
  RainfallHistoryChart,
  SingleSeriesLineChart,
  WaterLevelVsFlowChart,
} from '../components/Charts';
import { formatTime } from '../components/StatusText';

interface AnalyticsPageProps {
  drains: DrainSection[];
  networkSeries: DashboardPayload['networkSeries'];
  dark: boolean;
}

export function AnalyticsPage({ drains, networkSeries, dark }: AnalyticsPageProps) {
  const [selectedDrain, setSelectedDrain] = useState<string>('ALL');
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedDrain === 'ALL') {
      setReadings([]);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getSensorReadings(selectedDrain, 40)
      .then((res) => {
        if (active) setReadings(res.readings.filter((r) => r.isValid));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDrain]);

  const labels =
    selectedDrain === 'ALL'
      ? networkSeries.labels
      : readings.map((r) => formatTime(r.recordedAt));
  const levels =
    selectedDrain === 'ALL'
      ? networkSeries.avgWaterLevel
      : readings.map((r) => r.waterLevel);
  const flows =
    selectedDrain === 'ALL'
      ? networkSeries.avgWaterFlow
      : readings.map((r) => r.waterFlow);
  const rainfalls =
    selectedDrain === 'ALL'
      ? networkSeries.avgRainfall
      : readings.map((r) => r.rainfall);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Historical Analytics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review historical water-level, flow, rainfall, and correlation trends stored in the DrainSentry database.
          </p>
        </div>

        <select
          value={selectedDrain}
          onChange={(e) => setSelectedDrain(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Sections (Network Average)</option>
          {drains.map((d) => (
            <option key={d.id} value={d.id}>
              {d.id} · {d.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-64 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
      ) : (
        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Water Level vs Water Flow Comparison
            </h2>
            <WaterLevelVsFlowChart
              labels={labels}
              levelData={levels}
              flowData={flows}
              dark={dark}
              height={290}
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Water Level History (%)
              </h2>
              <SingleSeriesLineChart
                labels={labels}
                values={levels}
                label="Water Level (%)"
                color={dark ? '#38bdf8' : '#0f4c81'}
                yMax={100}
                dark={dark}
                height={230}
              />
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Water Flow History (L/min)
              </h2>
              <SingleSeriesLineChart
                labels={labels}
                values={flows}
                label="Water Flow (L/min)"
                color={dark ? '#34d399' : '#0f766e'}
                yMax={26}
                dark={dark}
                height={230}
              />
            </section>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Rainfall History (%)
            </h2>
            <RainfallHistoryChart
              labels={labels}
              rainfallData={rainfalls}
              dark={dark}
              height={220}
            />
          </section>
        </div>
      )}
    </div>
  );
}
