import { useEffect, useState, type FormEvent } from 'react';
import { Copy, Check, Download, RotateCcw, Moon, Sun } from 'lucide-react';
import { api } from '../lib/api';
import type { SystemSettings } from '../types/drainsentry';

interface SettingsPageProps {
  settings: SystemSettings;
  dark: boolean;
  onToggleDark: () => void;
  onSaveSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SettingsPage({
  settings,
  dark,
  onToggleDark,
  onSaveSettings,
  onResetDemo,
  onNotify,
}: SettingsPageProps) {
  const [form, setForm] = useState<SystemSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [espCode, setEspCode] = useState('');
  const [flaskStructure, setFlaskStructure] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    api.getEsp32Code().then((res) => {
      setEspCode(res.code);
      setFlaskStructure(res.flaskStructure);
    });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
      onNotify('Detection thresholds and operating preferences saved.');
    } finally {
      setSaving(false);
    }
  }

  function handleCopyCode() {
    navigator.clipboard.writeText(espCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function handleDownloadIno() {
    const blob = new Blob([espCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'esp32_sensor_code.ino';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Settings, Calibration & ESP32 Integration
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure illustrative blockage thresholds, switch theme or telemetry mode, and access complete ESP32 firmware and VS Code documentation.
        </p>
      </div>

      {/* Appearance & Reset */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Interface Appearance & Demo Controls
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Toggle light or dark mode, or restore all 10 sample sections to their initial baseline.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </section>

      {/* Thresholds Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Configurable Illustrative Thresholds
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Values below are illustrative educational defaults. Actual municipal deployments require hydraulic calibration and field testing.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">Operating Mode</span>
            <select
              value={form.operatingMode}
              onChange={(e) =>
                setForm({ ...form, operatingMode: e.target.value as 'simulation' | 'hardware' })
              }
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="simulation">Simulation Mode</option>
              <option value="hardware">ESP32 Hardware Mode</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Warning Water Level (%)
            </span>
            <input
              type="number"
              min={25}
              max={85}
              value={form.warningWaterLevelPct}
              onChange={(e) => setForm({ ...form, warningWaterLevelPct: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Critical Water Level (%)
            </span>
            <input
              type="number"
              min={40}
              max={98}
              value={form.criticalWaterLevelPct}
              onChange={(e) => setForm({ ...form, criticalWaterLevelPct: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Low Water Flow Threshold (L/min)
            </span>
            <input
              type="number"
              step="0.5"
              min={0.5}
              max={25}
              value={form.lowFlowThresholdLpm}
              onChange={(e) => setForm({ ...form, lowFlowThresholdLpm: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Heavy Rainfall Threshold (%)
            </span>
            <input
              type="number"
              min={30}
              max={95}
              value={form.heavyRainfallPct}
              onChange={(e) => setForm({ ...form, heavyRainfallPct: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Rising Level Trigger (+% delta)
            </span>
            <input
              type="number"
              min={2}
              max={30}
              value={form.risingLevelDeltaPct}
              onChange={(e) => setForm({ ...form, risingLevelDeltaPct: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Flow Drop Trigger (L/min)
            </span>
            <input
              type="number"
              step="0.5"
              min={0.5}
              max={15}
              value={form.flowDropDeltaLpm}
              onChange={(e) => setForm({ ...form, flowDropDeltaLpm: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Offline Sensor Timeout (mins)
            </span>
            <input
              type="number"
              min={2}
              max={120}
              value={form.offlineTimeoutMinutes}
              onChange={(e) => setForm({ ...form, offlineTimeoutMinutes: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-xs">
            <span className="text-slate-600 dark:text-slate-400 block mb-1">
              Simulation Interval (seconds)
            </span>
            <input
              type="number"
              min={3}
              max={60}
              value={form.simulationIntervalSeconds}
              onChange={(e) =>
                setForm({ ...form, simulationIntervalSeconds: Number(e.target.value) })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoSimulate}
              onChange={(e) => setForm({ ...form, autoSimulate: e.target.checked })}
            />
            Auto-advance readings in Simulation Mode
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>

      {/* Tabletop Hardware Prototype & ESP32 Arduino Code */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="aspect-video w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
            <img
              src="/src/assets/images/esp32_drain_prototype_1797874077747.jpg"
              alt="Tabletop acrylic clean-water drainage prototype with ESP32 enclosure, ultrasonic level sensor, inline flow sensor, and rain sensor"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Safe Tabletop Hardware Setup
            </h3>
            <p>
              Use an indoor acrylic channel with clean tap water only. Never enter real urban drains or expose prototype electronics to sewage.
            </p>
            <p>
              Place the ESP32 inside a waterproof polycarbonate enclosure and use a 1kΩ / 2kΩ voltage divider on the HC-SR04 Echo pin to step 5V down to 3.3V safely.
            </p>
            {flaskStructure && (
              <pre className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] overflow-x-auto text-slate-700 dark:text-slate-300 leading-relaxed">
                {flaskStructure}
              </pre>
            )}
          </div>
        </div>

        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                ESP32 Arduino IDE Firmware (esp32_sensor_code.ino)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Posts JSON water level, flow, and rainfall readings via Wi-Fi to POST /api/sensor-data.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadIno}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download .ino
              </button>
            </div>
          </div>

          <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-auto max-h-[420px] leading-relaxed border border-slate-800">
            {espCode || 'Loading ESP32 sketch...'}
          </pre>
        </div>
      </section>
    </div>
  );
}
