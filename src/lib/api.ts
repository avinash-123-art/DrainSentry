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

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const api = {
  getDashboard: () => request<DashboardPayload>('/api/dashboard'),
  getDrains: () => request<{ drains: DrainSection[] }>('/api/drains'),
  getDrainDetail: (drainId: string) =>
    request<DrainDetailPayload>(`/api/drains/${encodeURIComponent(drainId)}`),
  getSensorReadings: (drainId?: string, limit = 120) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (drainId) params.set('drain_id', drainId);
    return request<{ readings: SensorReading[] }>(`/api/sensor-readings?${params.toString()}`);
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
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getSensorHealth: () => request<{ sensors: SensorHealthRecord[] }>('/api/sensor-health'),
  getAlerts: (severity = 'all', unreadOnly = false) => {
    const params = new URLSearchParams();
    if (severity && severity !== 'all') params.set('severity', severity);
    if (unreadOnly) params.set('unread', 'true');
    const qs = params.toString();
    return request<{ alerts: AlertRecord[] }>(`/api/alerts${qs ? `?${qs}` : ''}`);
  },
  markAlertRead: (alertId: string) =>
    request<{ alert: AlertRecord }>(`/api/alerts/${encodeURIComponent(alertId)}/read`, {
      method: 'POST',
    }),
  markAllAlertsRead: () =>
    request<{ updated: number }>('/api/alerts/read-all', { method: 'POST' }),
  getFloodRisk: () => request<{ drains: DrainSection[] }>('/api/flood-risk'),
  getMaintenance: () =>
    request<{ tasks: MaintenanceTask[]; history: MaintenanceHistoryRecord[] }>('/api/maintenance'),
  createMaintenanceTask: (payload: {
    drainId: string;
    issueTitle: string;
    description: string;
    priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    assignedWorker: string;
  }) =>
    request<{ task: MaintenanceTask }>('/api/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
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
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  getReports: () => request<ReportsPayload>('/api/reports'),
  getSettings: () => request<{ settings: SystemSettings }>('/api/settings'),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<{ settings: SystemSettings; dashboard: DashboardPayload }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  triggerScenario: (scenario: ScenarioKey, drainId?: string) =>
    request<DashboardPayload>('/api/simulator/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario, drainId }),
    }),
  tickSimulation: () =>
    request<DashboardPayload>('/api/simulator/tick', { method: 'POST' }),
  resetSimulation: () =>
    request<DashboardPayload>('/api/simulator/reset', { method: 'POST' }),
  getEsp32Code: () =>
    request<{ filename: string; code: string; flaskStructure: string }>(
      '/api/hardware/esp32-code'
    ),
};
