import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { ESP32_ARDUINO_SKETCH, PYTHON_FLASK_GUIDE } from './server/esp32Code';
import { store } from './server/store';
import type { MaintenanceStatus, ScenarioKey } from './src/types/drainsentry';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const VALID_SCENARIOS: ScenarioKey[] = [
  'normal',
  'heavy_rainfall',
  'possible_blockage',
  'critical_water_level',
  'sensor_failure',
  'maintenance_completed',
];
const VALID_MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'Pending',
  'Assigned',
  'In Progress',
  'Completed',
];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // -------- REST API Endpoints --------

  app.get('/api/dashboard', (_req, res) => {
    res.json(store.getDashboard());
  });

  app.get('/api/drains', (_req, res) => {
    res.json({ drains: store.getDrains() });
  });

  app.get('/api/drains/:drainId', (req, res) => {
    const detail = store.getDrainDetail(req.params.drainId);
    if (!detail) {
      res.status(404).json({ error: 'Drain section not found.' });
      return;
    }
    res.json(detail);
  });

  app.get('/api/sensor-readings', (req, res) => {
    const drainId = typeof req.query.drain_id === 'string' ? req.query.drain_id : undefined;
    const rawLimit = Number(req.query.limit || 120);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 120;
    res.json({ readings: store.getSensorReadings(drainId, limit) });
  });

  app.post('/api/sensor-data', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    const { drain_id, device_id, water_level, water_flow, rainfall, source } = body;
    if (typeof drain_id !== 'string' || !drain_id.trim()) {
      res.status(400).json({ error: 'drain_id is required and must be a string.' });
      return;
    }
    if (water_level === undefined || water_flow === undefined || rainfall === undefined) {
      res.status(400).json({ error: 'water_level, water_flow, and rainfall are required.' });
      return;
    }

    const result = store.ingestSensorData({
      drain_id: drain_id.trim(),
      device_id: typeof device_id === 'string' ? device_id : undefined,
      water_level: Number(water_level),
      water_flow: Number(water_flow),
      rainfall: Number(rainfall),
      source: source === 'simulation' ? 'simulation' : 'hardware',
    });

    if ('error' in result) {
      res.status(404).json({ error: result.error });
      return;
    }

    res.status(result.invalid ? 202 : 201).json(result);
  });

  app.get('/api/sensor-health', (_req, res) => {
    res.json({ sensors: store.getSensorHealth() });
  });

  app.get('/api/alerts', (req, res) => {
    const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
    const unreadOnly = req.query.unread === 'true';
    res.json({ alerts: store.getAlerts(severity, unreadOnly) });
  });

  app.post('/api/alerts/read-all', (_req, res) => {
    const updated = store.markAllAlertsRead();
    res.json({ updated });
  });

  app.post('/api/alerts/:alertId/read', (req, res) => {
    const alert = store.markAlertRead(req.params.alertId);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    res.json({ alert });
  });

  app.get('/api/flood-risk', (_req, res) => {
    res.json({ drains: store.getFloodRisk() });
  });

  app.get('/api/maintenance', (_req, res) => {
    res.json({
      tasks: store.getMaintenanceTasks(),
      history: store.getMaintenanceHistory(),
    });
  });

  app.get('/api/maintenance/history', (_req, res) => {
    res.json({ history: store.getMaintenanceHistory() });
  });

  app.post('/api/maintenance', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    const { drainId, issueTitle, description, priority, assignedWorker } = body;
    if (typeof drainId !== 'string' || typeof issueTitle !== 'string') {
      res.status(400).json({ error: 'drainId and issueTitle are required strings.' });
      return;
    }
    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'Medium';
    const result = store.createMaintenanceTask({
      drainId: drainId.trim(),
      issueTitle,
      description: typeof description === 'string' ? description : '',
      priority: safePriority,
      assignedWorker: typeof assignedWorker === 'string' ? assignedWorker : 'Unassigned',
    });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ task: result });
  });

  app.put('/api/maintenance/:taskId', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    const status = VALID_MAINTENANCE_STATUSES.includes(body.status) ? body.status : undefined;
    const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : undefined;

    const updated = store.updateMaintenanceTask(req.params.taskId, {
      status,
      priority,
      assignedWorker: typeof body.assignedWorker === 'string' ? body.assignedWorker : undefined,
      inspectionNotes: typeof body.inspectionNotes === 'string' ? body.inspectionNotes : undefined,
      simulateImprovement: Boolean(body.simulateImprovement),
    });

    if (!updated) {
      res.status(404).json({ error: 'Maintenance task not found.' });
      return;
    }
    res.json({ task: updated, history: store.getMaintenanceHistory() });
  });

  app.get('/api/reports', (_req, res) => {
    res.json(store.getReports());
  });

  app.get('/api/reports/export', (req, res) => {
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'readings';
    const allowed = ['readings', 'alerts', 'maintenance', 'drains'];
    const type = allowed.includes(rawType) ? rawType : 'readings';
    const { filename, content } = store.exportCsv(type);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  });

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: store.getSettings() });
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    const settings = store.updateSettings(body);
    res.json({ settings, dashboard: store.getDashboard() });
  });

  app.post('/api/simulator/scenario', (req, res) => {
    const scenario = req.body?.scenario as ScenarioKey;
    const targetDrainId =
      typeof req.body?.drainId === 'string' ? req.body.drainId : undefined;
    if (!VALID_SCENARIOS.includes(scenario)) {
      res.status(400).json({ error: `Invalid scenario. Expected one of: ${VALID_SCENARIOS.join(', ')}` });
      return;
    }
    res.json(store.triggerScenario(scenario, targetDrainId));
  });

  app.post('/api/simulator/tick', (_req, res) => {
    res.json(store.tickSimulation());
  });

  app.post('/api/simulator/reset', (_req, res) => {
    res.json(store.resetDatabase());
  });

  app.get('/api/hardware/esp32-code', (_req, res) => {
    res.json({
      filename: 'esp32_sensor_code.ino',
      code: ESP32_ARDUINO_SKETCH,
      flaskStructure: PYTHON_FLASK_GUIDE,
    });
  });

  // -------- Frontend Serving --------
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DrainSentry server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DrainSentry server:', err);
  process.exit(1);
});
