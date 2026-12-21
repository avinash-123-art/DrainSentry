import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../lib/api';
import {
  SAMPLE_WORKERS,
  type DrainSection,
  type MaintenanceHistoryRecord,
  type MaintenanceStatus,
  type MaintenanceTask,
} from '../types/drainsentry';
import { formatDateTime, maintenanceStatusClass } from '../components/StatusText';

interface MaintenancePageProps {
  drains: DrainSection[];
  prefill?: { drainId: string; title: string; description: string } | null;
  onClearPrefill: () => void;
  onChanged: () => void;
  onNotify: (msg: string) => void;
}

const STATUS_OPTIONS: MaintenanceStatus[] = [
  'Pending',
  'Assigned',
  'In Progress',
  'Completed',
];

export function MaintenancePage({
  drains,
  prefill,
  onClearPrefill,
  onChanged,
  onNotify,
}: MaintenancePageProps) {
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [history, setHistory] = useState<MaintenanceHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceStatus>('ALL');

  // Create form
  const [drainId, setDrainId] = useState(drains[0]?.id || 'DRAIN_003');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('High');
  const [worker, setWorker] = useState<string>(SAMPLE_WORKERS[0]);
  const [submitting, setSubmitting] = useState(false);

  // Inline note editing state
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [simulateRecovery, setSimulateRecovery] = useState<Record<string, boolean>>({});

  async function loadData() {
    try {
      const res = await api.getMaintenance();
      setTasks(res.tasks);
      setHistory(res.history);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (prefill) {
      setDrainId(prefill.drainId);
      setTitle(prefill.title);
      setDescription(prefill.description);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await api.createMaintenanceTask({
        drainId,
        issueTitle: title,
        description,
        priority,
        assignedWorker: worker,
      });
      setTitle('');
      setDescription('');
      await loadData();
      onChanged();
      onNotify(`Maintenance task created for ${drainId}.`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateTask(
    task: MaintenanceTask,
    patch: {
      status?: MaintenanceStatus;
      assignedWorker?: string;
      inspectionNotes?: string;
      simulateImprovement?: boolean;
    }
  ) {
    await api.updateMaintenanceTask(task.id, patch);
    await loadData();
    onChanged();
    if (patch.status === 'Completed') {
      onNotify(`Task ${task.id} completed and before/after readings logged.`);
    }
  }

  const filteredTasks =
    statusFilter === 'ALL' ? tasks : tasks.filter((t) => t.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Maintenance Management
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Log inspection tasks, assign sample maintenance teams, track progress, and verify before-vs-after sensor improvements. Workers and authorities are never automatically contacted.
        </p>
      </div>

      {/* Create Task Form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Create Maintenance Task
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Drain Section</label>
            <select
              value={drainId}
              onChange={(e) => setDrainId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              {drains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Assign Sample Team
            </label>
            <select
              value={worker}
              onChange={(e) => setWorker(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              {SAMPLE_WORKERS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Task Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Inspect grate inlet for silt buildup"
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Observation / Inspection Notes
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary of suspected blockage or flow change"
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F4C81] hover:bg-[#0c3f6b] dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Add Maintenance Task
            </button>
          </div>
        </form>
      </section>

      {/* Task Board / List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Active & Past Tasks ({filteredTasks.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            {(['ALL', ...STATUS_OPTIONS] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-32 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
        ) : filteredTasks.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No tasks found for this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((task) => {
              const isCompleted = task.status === 'Completed';
              const simChecked = simulateRecovery[task.id] ?? true;
              return (
                <div
                  key={task.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{task.id}</span>
                        <span>·</span>
                        <span className="font-mono">{task.drainId}</span>
                        <span>·</span>
                        <span>Priority: {task.priority}</span>
                        <span>·</span>
                        <span className={maintenanceStatusClass(task.status)}>{task.status}</span>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                        {task.issueTitle} — {task.drainName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {task.description}
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 text-right">
                      <div>Before: L {task.beforeWaterLevel.toFixed(1)}% · F {task.beforeWaterFlow.toFixed(1)} L/m</div>
                      {task.afterWaterLevel !== null && task.afterWaterFlow !== null && (
                        <div className="text-emerald-700 dark:text-emerald-400">
                          After: L {task.afterWaterLevel.toFixed(1)}% · F {task.afterWaterFlow.toFixed(1)} L/m
                        </div>
                      )}
                    </div>
                  </div>

                  {!isCompleted ? (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                      <select
                        value={task.assignedWorker}
                        onChange={(e) =>
                          handleUpdateTask(task, { assignedWorker: e.target.value })
                        }
                        className="lg:col-span-3 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                      >
                        {SAMPLE_WORKERS.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={notesDraft[task.id] ?? task.inspectionNotes}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        placeholder="Record inspection notes..."
                        className="lg:col-span-4 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                      />

                      <label className="lg:col-span-2 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={simChecked}
                          onChange={(e) =>
                            setSimulateRecovery((prev) => ({
                              ...prev,
                              [task.id]: e.target.checked,
                            }))
                          }
                        />
                        Simulate post-clean recovery
                      </label>

                      <div className="lg:col-span-3 flex items-center justify-end gap-2">
                        {task.status !== 'In Progress' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateTask(task, {
                                status: 'In Progress',
                                inspectionNotes: notesDraft[task.id] ?? task.inspectionNotes,
                              })
                            }
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            Start Work
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateTask(task, {
                              status: 'Completed',
                              inspectionNotes: notesDraft[task.id] ?? task.inspectionNotes,
                              simulateImprovement: simChecked,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer whitespace-nowrap"
                        >
                          Mark Completed
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap justify-between gap-2">
                      <span>{task.outcomeSummary || task.inspectionNotes}</span>
                      <span className="font-mono">
                        {task.assignedWorker} · Completed {task.completedAt ? formatDateTime(task.completedAt) : '—'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Maintenance History & Before/After Verification */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Maintenance History & Before/After Verification ({history.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Drain Section</th>
                <th className="py-3 px-4 font-medium">Team</th>
                <th className="py-3 px-4 font-medium text-right">Level Before / After</th>
                <th className="py-3 px-4 font-medium text-right">Flow Before / After</th>
                <th className="py-3 px-4 font-medium">Outcome</th>
                <th className="py-3 px-4 font-medium text-right">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {h.drainId} · {h.drainName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{h.actionSummary}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{h.worker}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                    {h.beforeWaterLevel.toFixed(1)}% → {h.afterWaterLevel.toFixed(1)}% ({h.levelDelta > 0 ? '+' : ''}
                    {h.levelDelta.toFixed(1)}%)
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                    {h.beforeWaterFlow.toFixed(1)} → {h.afterWaterFlow.toFixed(1)} L/m ({h.flowDelta > 0 ? '+' : ''}
                    {h.flowDelta.toFixed(1)})
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    <span
                      className={
                        h.verifiedImproved
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-amber-700 dark:text-amber-400 font-medium'
                      }
                    >
                      {h.verifiedImproved ? 'Improved' : 'Monitor further'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatDateTime(h.completedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
