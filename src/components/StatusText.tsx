import type {
  AlertSeverity,
  DrainCondition,
  FloodRiskLevel,
  MaintenanceStatus,
  SensorHealthStatus,
} from '../types/drainsentry';

export function conditionLabel(condition: DrainCondition): string {
  if (condition === 'RED') return 'Critical';
  if (condition === 'YELLOW') return 'Warning';
  return 'Normal';
}

export function conditionTextClass(condition: DrainCondition): string {
  if (condition === 'RED') return 'text-red-700 dark:text-red-400 font-semibold';
  if (condition === 'YELLOW') return 'text-amber-700 dark:text-amber-400 font-semibold';
  return 'text-emerald-700 dark:text-emerald-400 font-semibold';
}

export function conditionBarClass(condition: DrainCondition): string {
  if (condition === 'RED') return 'bg-red-600 dark:bg-red-500';
  if (condition === 'YELLOW') return 'bg-amber-500 dark:bg-amber-400';
  return 'bg-emerald-600 dark:bg-emerald-500';
}

export function riskTextClass(risk: FloodRiskLevel): string {
  switch (risk) {
    case 'Critical Risk':
      return 'text-red-700 dark:text-red-400 font-semibold';
    case 'High Risk':
      return 'text-orange-700 dark:text-orange-400 font-semibold';
    case 'Moderate Risk':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    default:
      return 'text-emerald-700 dark:text-emerald-400 font-medium';
  }
}

export function severityTextClass(severity: AlertSeverity): string {
  if (severity === 'Critical') return 'text-red-700 dark:text-red-400 font-semibold';
  if (severity === 'Warning') return 'text-amber-700 dark:text-amber-400 font-semibold';
  return 'text-sky-700 dark:text-sky-400 font-medium';
}

export function sensorHealthTextClass(status: SensorHealthStatus): string {
  if (status === 'Offline') return 'text-red-700 dark:text-red-400 font-semibold';
  if (status === 'Warning') return 'text-amber-700 dark:text-amber-400 font-semibold';
  return 'text-emerald-700 dark:text-emerald-400 font-medium';
}

export function maintenanceStatusClass(status: MaintenanceStatus): string {
  switch (status) {
    case 'Completed':
      return 'text-emerald-700 dark:text-emerald-400 font-semibold';
    case 'In Progress':
      return 'text-sky-700 dark:text-sky-400 font-semibold';
    case 'Assigned':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    default:
      return 'text-slate-600 dark:text-slate-300 font-medium';
  }
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function relativeMinutes(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}
