import { useState, type FormEvent } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { api } from '../lib/api';
import type {
  DrainSection,
  OperatingMode,
  SensorHealthRecord,
  SystemSettings,
} from '../types/drainsentry';
import { formatDateTime, sensorHealthTextClass } from '../components/StatusText';

interface SensorsPageProps {
  drains: DrainSection[];
  sensorHealth: SensorHealthRecord[];
  settings: SystemSettings;
  onModeChange: (mode: OperatingMode) => void;
  onRefresh: () => void;
  onTickSimulation: () => void;
  onNotify: (msg: string) => void;
}

export function SensorsPage({
  drains,
  sensorHealth,
  settings,
  onModeChange,
  onRefresh,
  onTickSimulation,
  onNotify,
}: SensorsPageProps) {
  const [drainId, setDrainId] = useState(drains[0]?.id || 'DRAIN_001');
  const [deviceId, setDeviceId] = useState('ESP32_001');
  const [waterLevel, setWaterLevel] = useState('65');
  const [waterFlow, setWaterFlow] = useState('12.5');
  const [rainfall, setRainfall] = useState('70');
  const [submitting, setSubmitting] = useState(false);
  const [responseMsg, setResponseMsg] = useState<string | null>(null);

  async function handleSendPayload(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResponseMsg(null);
    try {
      const res = await api.postSensorData({
        drain_id: drainId,
        device_id: deviceId,
        water_level: Number(waterLevel),
        water_flow: Number(waterFlow),
        rainfall: Number(rainfall),
        source: 'hardware',
      });
      if (res.invalid) {
        setResponseMsg(
          `HTTP 202: Payload received and flagged as INVALID sensor data (${res.reading.validationNote}). Not interpreted as a blockage.`
        );
      } else {
        setResponseMsg(
          `HTTP 201: Reading saved for ${res.drain.id}. Condition: ${res.drain.condition} · Risk: ${res.drain.floodRiskLevel}.`
        );
      }
      onNotify(`Posted ESP32 telemetry payload for ${drainId}.`);
      onRefresh();
    } catch (err) {
      setResponseMsg(err instanceof Error ? err.message : 'Failed to send sensor payload.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Live Sensors & Health Monitoring
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Switch between Simulation Mode and ESP32 Hardware Mode, monitor device health, and test incoming JSON payloads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onModeChange('simulation')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                settings.operatingMode === 'simulation'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Simulation Mode
            </button>
            <button
              type="button"
              onClick={() => onModeChange('hardware')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                settings.operatingMode === 'hardware'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ESP32 Hardware Mode
            </button>
          </div>
          {settings.operatingMode === 'simulation' && (
            <button
              type="button"
              onClick={onTickSimulation}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Step Simulation
            </button>
          )}
        </div>
      </div>

      {/* Mode Clarity Note */}
      <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {settings.operatingMode === 'simulation' ? 'Simulation Mode Active: ' : 'ESP32 Hardware Mode Active: '}
        </span>
        {settings.operatingMode === 'simulation'
          ? 'Readings update automatically with illustrative software-generated values. Never confuse simulated telemetry with physical field measurements.'
          : 'Auto-simulation is paused. Send HTTP POST requests containing JSON sensor payloads to /api/sensor-data from your ESP32 or use the tester below.'}
      </div>

      {/* Sensor Health Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Sensor Health Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Disconnected, invalid, or unusually constant readings are flagged as sensor faults — never as proof of drainage blockage.
            </p>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            Online {sensorHealth.filter((h) => h.status === 'Online').length} · Warning{' '}
            {sensorHealth.filter((h) => h.status === 'Warning').length} · Offline{' '}
            {sensorHealth.filter((h) => h.status === 'Offline').length}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Device / Drain</th>
                <th className="py-3 px-4 font-medium">Health</th>
                <th className="py-3 px-4 font-medium text-right">Last Seen</th>
                <th className="py-3 px-4 font-medium text-right">Missing</th>
                <th className="py-3 px-4 font-medium text-right">Invalid</th>
                <th className="py-3 px-4 font-medium text-right">Stalled</th>
                <th className="py-3 px-4 font-medium">Diagnostic Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sensorHealth.map((h) => (
                <tr key={h.drainId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      <span className="font-mono text-xs text-slate-500 mr-2">{h.deviceId}</span>
                      {h.drainName}
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {h.drainId}
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-xs whitespace-nowrap ${sensorHealthTextClass(h.status)}`}>
                    {h.status}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {formatDateTime(h.lastReadingAt)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {h.missingReadingsCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {h.invalidReadingsCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {h.constantReadingsCount}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                    {h.issues.length > 0 ? h.issues.join(' ') : h.recommendedCheck}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive ESP32 REST Payload Tester */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Test Hardware Endpoint (POST /api/sensor-data)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Send a sample JSON payload matching the ESP32 format to verify validation, blockage rules, flood risk updates, and alert generation.
          </p>
        </div>

        <form onSubmit={handleSendPayload} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Drain ID</label>
            <select
              value={drainId}
              onChange={(e) => {
                setDrainId(e.target.value);
                const match = drains.find((d) => d.id === e.target.value);
                if (match) setDeviceId(match.deviceId);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              {drains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Device ID</label>
            <input
              type="text"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Water Level (%)</label>
            <input
              type="number"
              step="0.1"
              value={waterLevel}
              onChange={(e) => setWaterLevel(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Water Flow (L/min)</label>
            <input
              type="number"
              step="0.1"
              value={waterFlow}
              onChange={(e) => setWaterFlow(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Rainfall (%)</label>
            <input
              type="number"
              step="0.1"
              value={rainfall}
              onChange={(e) => setRainfall(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            Send Reading
          </button>
        </form>

        {responseMsg && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
            {responseMsg}
          </div>
        )}
      </section>
    </div>
  );
}
