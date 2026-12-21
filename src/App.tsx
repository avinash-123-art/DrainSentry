import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CloudRain,
  FileText,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  Radio,
  RefreshCw,
  Settings,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import type {
  AlertRecord,
  AppPage,
  DashboardPayload,
  OperatingMode,
  ScenarioKey,
  SensorHealthRecord,
  SystemSettings,
} from './types/drainsentry';
import { DrainDetailDrawer } from './components/DrainDetailDrawer';
import { DashboardPage } from './pages/DashboardPage';
import { MonitoringPage } from './pages/MonitoringPage';
import { SensorsPage } from './pages/SensorsPage';
import { MapPage } from './pages/MapPage';
import { BlockagePage } from './pages/BlockagePage';
import { FloodRiskPage } from './pages/FloodRiskPage';
import { AlertsPage } from './pages/AlertsPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'monitoring', label: 'Drain Monitoring', icon: Activity },
  { id: 'sensors', label: 'Live Sensors', icon: Radio },
  { id: 'map', label: 'Drain Network Map', icon: MapPin },
  { id: 'blockage', label: 'Blockage Detection', icon: AlertTriangle },
  { id: 'flood_risk', label: 'Flood Risk', icon: CloudRain },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
  { id: 'analytics', label: 'Historical Analytics', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings & ESP32', icon: Settings },
];

export default function App() {
  const [page, setPage] = useState<AppPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('drainsentry-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [sensorHealth, setSensorHealth] = useState<SensorHealthRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyScenario, setBusyScenario] = useState(false);
  const [selectedDrainId, setSelectedDrainId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [taskPrefill, setTaskPrefill] = useState<{
    drainId: string;
    title: string;
    description: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('drainsentry-theme', dark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [dark]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [dash, al, sh] = await Promise.all([
        api.getDashboard(),
        api.getAlerts(),
        api.getSensorHealth(),
      ]);
      setDashboard(dash);
      setAlerts(al.alerts);
      setSensorHealth(sh.sensors);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to DrainSentry server.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  // Auto-advance simulation when enabled in Simulation Mode
  useEffect(() => {
    if (!dashboard) return;
    const { operatingMode, autoSimulate, simulationIntervalSeconds } = dashboard.settings;
    if (operatingMode !== 'simulation' || !autoSimulate) return;

    const intervalMs = Math.max(4, simulationIntervalSeconds) * 1000;
    const timer = setInterval(async () => {
      try {
        await api.tickSimulation();
        await loadAll(false);
      } catch {
        // Ignore transient background tick error
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [
    dashboard?.settings.operatingMode,
    dashboard?.settings.autoSimulate,
    dashboard?.settings.simulationIntervalSeconds,
    loadAll,
  ]);

  const handleTriggerScenario = async (scenario: ScenarioKey) => {
    setBusyScenario(true);
    try {
      await api.triggerScenario(scenario);
      await loadAll(false);
      notify(`Simulated scenario applied: ${scenario.replace(/_/g, ' ')}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to apply scenario.');
    } finally {
      setBusyScenario(false);
    }
  };

  const handleModeChange = async (mode: OperatingMode) => {
    await api.updateSettings({ operatingMode: mode });
    await loadAll(false);
    notify(
      mode === 'simulation'
        ? 'Switched to Simulation Mode (illustrative demo data).'
        : 'Switched to ESP32 Hardware Mode (awaiting POST /api/sensor-data).'
    );
  };

  const handleSaveSettings = async (patch: Partial<SystemSettings>) => {
    await api.updateSettings(patch);
    await loadAll(false);
  };

  const handleResetDemo = async () => {
    await api.resetSimulation();
    await loadAll(false);
    notify('Demo dataset restored to initial baseline.');
  };

  const handleMarkAlertRead = async (alertId: string) => {
    await api.markAlertRead(alertId);
    await loadAll(false);
  };

  const handleMarkAllAlertsRead = async () => {
    await api.markAllAlertsRead();
    await loadAll(false);
    notify('All alerts marked as read.');
  };

  const handleTickSimulation = async () => {
    await api.tickSimulation();
    await loadAll(false);
    notify('Simulation readings stepped forward.');
  };

  const handleCreateTaskJump = (drainId: string, title: string, description: string) => {
    setSelectedDrainId(null);
    setTaskPrefill({ drainId, title, description });
    setPage('maintenance');
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === page) || NAV_ITEMS[0];

  const handleNavClick = (id: AppPage) => {
    setPage(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800">
        <div className="font-display text-lg font-bold tracking-tight text-[#0F4C81] dark:text-sky-400">
          DrainSentry
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Drain Maintenance Assistant
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          const badge =
            item.id === 'alerts' && dashboard && dashboard.summary.unreadAlerts > 0
              ? dashboard.summary.unreadAlerts
              : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0F4C81]/10 text-[#0F4C81] font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {badge !== null && (
                <span className="font-mono tabular-nums text-xs font-semibold text-red-700 dark:text-red-400 shrink-0">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {dashboard && (
        <div className="px-4 py-3.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-medium text-slate-700 dark:text-slate-300">
            {dashboard.settings.operatingMode === 'simulation'
              ? 'Simulation Mode'
              : 'ESP32 Hardware Mode'}
          </div>
          <div className="mt-0.5 font-mono tabular-nums">
            {dashboard.summary.totalDrains} sections · {dashboard.summary.sensorsOnline} online
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50">
          <div className="w-64 max-w-[85vw] h-full">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 cursor-pointer"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute top-3 right-3 p-2 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
              <span className="hidden sm:inline">DrainSentry / </span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => loadAll(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loading && !dashboard && (
            <div className="space-y-6">
              <div className="h-12 w-72 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
            </div>
          )}

          {error && !dashboard && (
            <div className="p-6 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300 space-y-3">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => loadAll(true)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          )}

          {dashboard && (
            <>
              {page === 'dashboard' && (
                <DashboardPage
                  data={dashboard}
                  dark={dark}
                  busyScenario={busyScenario}
                  onTriggerScenario={handleTriggerScenario}
                  onSelectDrain={setSelectedDrainId}
                  onMarkAlertRead={handleMarkAlertRead}
                  onNavigate={setPage}
                />
              )}
              {page === 'monitoring' && (
                <MonitoringPage
                  drains={dashboard.drains}
                  onSelectDrain={setSelectedDrainId}
                />
              )}
              {page === 'sensors' && (
                <SensorsPage
                  drains={dashboard.drains}
                  sensorHealth={sensorHealth}
                  settings={dashboard.settings}
                  onModeChange={handleModeChange}
                  onRefresh={() => loadAll(false)}
                  onTickSimulation={handleTickSimulation}
                  onNotify={notify}
                />
              )}
              {page === 'map' && (
                <MapPage
                  drains={dashboard.drains}
                  onSelectDrain={setSelectedDrainId}
                />
              )}
              {page === 'blockage' && (
                <BlockagePage
                  drains={dashboard.drains}
                  settings={dashboard.settings}
                  onSelectDrain={setSelectedDrainId}
                  onCreateTask={handleCreateTaskJump}
                />
              )}
              {page === 'flood_risk' && (
                <FloodRiskPage
                  drains={dashboard.drains}
                  dark={dark}
                  onSelectDrain={setSelectedDrainId}
                />
              )}
              {page === 'alerts' && (
                <AlertsPage
                  alerts={alerts}
                  onMarkRead={handleMarkAlertRead}
                  onMarkAllRead={handleMarkAllAlertsRead}
                  onSelectDrain={setSelectedDrainId}
                  onCreateTask={handleCreateTaskJump}
                />
              )}
              {page === 'maintenance' && (
                <MaintenancePage
                  drains={dashboard.drains}
                  prefill={taskPrefill}
                  onClearPrefill={() => setTaskPrefill(null)}
                  onChanged={() => loadAll(false)}
                  onNotify={notify}
                />
              )}
              {page === 'analytics' && (
                <AnalyticsPage
                  drains={dashboard.drains}
                  networkSeries={dashboard.networkSeries}
                  dark={dark}
                />
              )}
              {page === 'reports' && <ReportsPage />}
              {page === 'settings' && (
                <SettingsPage
                  settings={dashboard.settings}
                  dark={dark}
                  onToggleDark={() => setDark((d) => !d)}
                  onSaveSettings={handleSaveSettings}
                  onResetDemo={handleResetDemo}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Slide-over detail drawer */}
      <DrainDetailDrawer
        drainId={selectedDrainId}
        dark={dark}
        onClose={() => setSelectedDrainId(null)}
        onCreateTask={handleCreateTaskJump}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium border border-slate-800 dark:border-slate-300 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
