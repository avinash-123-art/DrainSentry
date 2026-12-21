import { useMemo, useState } from 'react';
import { CheckCheck, Wrench } from 'lucide-react';
import type { AlertRecord } from '../types/drainsentry';
import { formatDateTime, severityTextClass } from '../components/StatusText';

interface AlertsPageProps {
  alerts: AlertRecord[];
  onMarkRead: (alertId: string) => void;
  onMarkAllRead: () => void;
  onSelectDrain: (drainId: string) => void;
  onCreateTask: (drainId: string, title: string, description: string) => void;
}

export function AlertsPage({
  alerts,
  onMarkRead,
  onMarkAllRead,
  onSelectDrain,
  onCreateTask,
}: AlertsPageProps) {
  const [severity, setSeverity] = useState<'all' | 'Critical' | 'Warning' | 'Info'>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (severity !== 'all' && a.severity !== severity) return false;
      if (unreadOnly && a.isRead) return false;
      return true;
    });
  }, [alerts, severity, unreadOnly]);

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Alerts & Notifications
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            In-app alert feed covering suspected blockages, critical water levels, flood risk, and sensor health. Email and SMS are optional future integrations.
          </p>
        </div>
        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={onMarkAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <CheckCheck className="w-4 h-4" />
          Mark All Read ({unreadCount})
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {(['all', 'Critical', 'Warning', 'Info'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSeverity(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                severity === lvl
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lvl === 'all' ? 'All Severities' : lvl}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-700"
          />
          Unread only
        </label>
      </div>

      {/* List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No alerts match the selected filters.
          </div>
        ) : (
          filtered.map((alert) => (
            <div
              key={alert.id}
              className={`p-5 transition-colors ${
                alert.isRead ? 'opacity-80' : 'bg-slate-50/60 dark:bg-slate-800/30'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={severityTextClass(alert.severity)}>{alert.severity}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{alert.category}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <button
                      type="button"
                      onClick={() => onSelectDrain(alert.drainId)}
                      className="font-mono text-[#0F4C81] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {alert.drainId}
                    </button>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatDateTime(alert.createdAt)}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {alert.source === 'simulation' ? 'Simulated' : 'Hardware'} · {alert.status}
                    </span>
                  </div>

                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {alert.title} — {alert.drainName}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {alert.explanation}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recommended action: {alert.recommendedAction}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTask(alert.drainId, alert.title, alert.explanation)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Create Task
                  </button>
                  {!alert.isRead && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(alert.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer whitespace-nowrap"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
