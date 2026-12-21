import type {
  AlertRecord,
  DashboardPayload,
  DrainDetailPayload,
  DrainSection,
  MaintenanceHistoryRecord,
  MaintenanceStatus,
  MaintenanceTask,
  ReportsPayload,
  ScenarioKey,
  SensorHealthRecord,
  SensorReading,
  SystemSettings,
} from '../types/drainsentry';
import { localEngine } from './localEngine';

let useLocalFallback = false;

async function request<T>(
  url: string,
  fallbackFn: () => T,
  options?: RequestInit
): Promise<T> {
  if (useLocalFallback) {
    return fallbackFn();
  }

  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...options,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    // On static hosts like Vercel, missing /api/* routes return HTTP 404 or HTML index.html
    if (res.status === 404 || (!isJson && res.ok) || (!isJson && res.status >= 400)) {
      useLocalFallback = true;
      return fallbackFn();
    }

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody?.error) message = errBody.error;
      } catch {
        // Fallback message
      }
      throw new Error(message);
    }

    return (await res.json()) as T;
  } catch (err) {
    // Only fall back on network errors or missing backend; rethrow explicit validation errors
    if (err instanceof TypeError) {
      useLocalFallback = true;
      return fallbackFn();
    }
    throw err;
  }
}

export const api = {
  isUsingLocalFallback: () => useLocalFallback,
  getDashboard: () =>
    request<DashboardPayload>('/api/dashboard', () => localEngine.getDashboard()),
  getDrains: () =>
    request<{ drains: DrainSection[] }>('/api/drains', () => localEngine.getDrains()),
  getDrainDetail: (drainId: string) =>
    request<DrainDetailPayload>(
      `/api/drains/${encodeURIComponent(drainId)}`,
      () => localEngine.getDrainDetail(drainId)
    ),
  getSensorReadings: (drainId?: string, limit = 120) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (drainId) params.set('drain_id', drainId);
    return request<{ readings: SensorReading[] }>(
      `/api/sensor-readings?${params.toString()}`,
      () => localEngine.getSensorReadings(drainId, limit)
    );
  },
  postSensorData: (payload: {
    drain_id: string;
    device_id?: string;
    water_level: number;
    water_flow: number;
    rainfall: number;
    source?: 'hardware' | 'simulation';
  }) =>
    request<{ reading: SensorReading; drain: DrainSection; invalid: boolean }>(
      '/api/sensor-data',
      () => localEngine.postSensorData(payload),
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getSensorHealth: () =>
    request<{ sensors: SensorHealthRecord[] }>('/api/sensor-health', () =>
      localEngine.getSensorHealth()
    ),
  getAlerts: (severity = 'all', unreadOnly = false) => {
    const params = new URLSearchParams();
    if (severity && severity !== 'all') params.set('severity', severity);
    if (unreadOnly) params.set('unread', 'true');
    const qs = params.toString();
    return request<{ alerts: AlertRecord[] }>(
      `/api/alerts${qs ? `?${qs}` : ''}`,
      () => localEngine.getAlerts(severity, unreadOnly)
    );
  },
  markAlertRead: (alertId: string) =>
    request<{ alert: AlertRecord }>(
      `/api/alerts/${encodeURIComponent(alertId)}/read`,
      () => localEngine.markAlertRead(alertId),
      { method: 'POST' }
    ),
  markAllAlertsRead: () =>
    request<{ updated: number }>(
      '/api/alerts/read-all',
      () => localEngine.markAllAlertsRead(),
      { method: 'POST' }
    ),
  getFloodRisk: () =>
    request<{ drains: DrainSection[] }>('/api/flood-risk', () => localEngine.getFloodRisk()),
  getMaintenance: () =>
    request<{ tasks: MaintenanceTask[]; history: MaintenanceHistoryRecord[] }>(
      '/api/maintenance',
      () => localEngine.getMaintenance()
    ),
  createMaintenanceTask: (payload: {
    drainId: string;
    issueTitle: string;
    description: string;
    priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    assignedWorker: string;
  }) =>
    request<{ task: MaintenanceTask }>(
      '/api/maintenance',
      () => localEngine.createMaintenanceTask(payload),
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  updateMaintenanceTask: (
    taskId: string,
    payload: {
      status?: MaintenanceStatus;
      assignedWorker?: string;
      inspectionNotes?: string;
      priority?: 'Low' | 'Medium' | 'High' | 'Urgent';
      simulateImprovement?: boolean;
    }
  ) =>
    request<{ task: MaintenanceTask; history: MaintenanceHistoryRecord[] }>(
      `/api/maintenance/${encodeURIComponent(taskId)}`,
      () => localEngine.updateMaintenanceTask(taskId, payload),
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  getReports: () =>
    request<ReportsPayload>('/api/reports', () => localEngine.getReports()),
  getSettings: () =>
    request<{ settings: SystemSettings }>('/api/settings', () => localEngine.getSettings()),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<{ settings: SystemSettings; dashboard: DashboardPayload }>(
      '/api/settings',
      () => localEngine.updateSettings(payload),
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  triggerScenario: (scenario: ScenarioKey, drainId?: string) =>
    request<DashboardPayload>(
      '/api/simulator/scenario',
      () => localEngine.triggerScenario(scenario, drainId),
      {
        method: 'POST',
        body: JSON.stringify({ scenario, drainId }),
      }
    ),
  tickSimulation: () =>
    request<DashboardPayload>(
      '/api/simulator/tick',
      () => localEngine.tickSimulation(),
      { method: 'POST' }
    ),
  resetSimulation: () =>
    request<DashboardPayload>(
      '/api/simulator/reset',
      () => localEngine.resetDatabase(),
      { method: 'POST' }
    ),
  getEsp32Code: () =>
    request<{ filename: string; code: string; flaskStructure: string }>(
      '/api/hardware/esp32-code',
      () => localEngine.getEsp32Code()
    ),
  async downloadCsv(type: 'readings' | 'alerts' | 'maintenance' | 'drains') {
    if (!useLocalFallback) {
      try {
        const res = await fetch(`/api/reports/export?type=${encodeURIComponent(type)}`);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('text/csv')) {
          const text = await res.text();
          triggerDownload(`drainsentry_${type}.csv`, text);
          return;
        }
        useLocalFallback = true;
      } catch {
        useLocalFallback = true;
      }
    }
    const { filename, content } = localEngine.exportCsv(type);
    triggerDownload(filename, content);
  },
};

function triggerDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
