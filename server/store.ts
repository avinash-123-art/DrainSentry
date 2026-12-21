import fs from 'fs';
import path from 'path';
import type {
  AlertCategory,
  AlertRecord,
  AlertSeverity,
  DashboardPayload,
  DrainDetailPayload,
  DrainSection,
  MaintenanceHistoryRecord,
  MaintenanceStatus,
  MaintenanceTask,
  OperatingMode,
  ReportsPayload,
  ScenarioKey,
  SensorHealthRecord,
  SensorReading,
  SystemSettings,
} from '../src/types/drainsentry';
import {
  evaluateBlockage,
  evaluateFloodRisk,
  evaluateSensorHealth,
  getRainfallStatus,
} from './engines';

interface DatabaseSchema {
  drain_sections: DrainSection[];
  sensor_readings: SensorReading[];
  alerts: AlertRecord[];
  maintenance_tasks: MaintenanceTask[];
  maintenance_history: MaintenanceHistoryRecord[];
  sensor_health: SensorHealthRecord[];
  system_settings: SystemSettings;
  forced_offline_ids: string[];
  nextReadingId: number;
  nextAlertSeq: number;
  nextTaskSeq: number;
  nextHistorySeq: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'instance');
const DB_FILE = path.join(DATA_DIR, 'drainsentry_db.json');

const DEFAULT_SETTINGS: SystemSettings = {
  operatingMode: 'simulation',
  autoSimulate: true,
  simulationIntervalSeconds: 8,
  warningWaterLevelPct: 60,
  criticalWaterLevelPct: 80,
  lowFlowThresholdLpm: 6.5,
  heavyRainfallPct: 65,
  risingLevelDeltaPct: 8,
  flowDropDeltaLpm: 3.0,
  sustainedHighLevelCount: 3,
  suddenChangeDeltaPct: 18,
  offlineTimeoutMinutes: 15,
  constantReadingLimit: 5,
  activeGlobalScenario: 'normal',
  lastUpdated: new Date().toISOString(),
};

// Clearly labeled demonstration coordinates around an illustrative urban grid (Bengaluru civic demo bounds)
const SEED_DRAINS: Array<{
  id: string;
  name: string;
  zone: string;
  deviceId: string;
  lat: number;
  lng: number;
  baseLevel: number;
  baseFlow: number;
  baseRain: number;
}> = [
  { id: 'DRAIN_001', name: 'MG Road Storm Inlet', zone: 'Central Zone', deviceId: 'ESP32_001', lat: 12.9756, lng: 77.6066, baseLevel: 34, baseFlow: 15.2, baseRain: 22 },
  { id: 'DRAIN_002', name: 'Residency Cross Culvert', zone: 'Central Zone', deviceId: 'ESP32_002', lat: 12.9682, lng: 77.6012, baseLevel: 42, baseFlow: 13.8, baseRain: 25 },
  { id: 'DRAIN_003', name: 'Indiranagar 100ft Channel', zone: 'East Zone', deviceId: 'ESP32_003', lat: 12.9784, lng: 77.6408, baseLevel: 71, baseFlow: 4.8, baseRain: 58 },
  { id: 'DRAIN_004', name: 'Koramangala Tank Feeder', zone: 'South Zone', deviceId: 'ESP32_004', lat: 12.9352, lng: 77.6245, baseLevel: 84, baseFlow: 3.4, baseRain: 74 },
  { id: 'DRAIN_005', name: 'Jayanagar 4th Block Grate', zone: 'South Zone', deviceId: 'ESP32_005', lat: 12.9255, lng: 77.5938, baseLevel: 29, baseFlow: 16.4, baseRain: 18 },
  { id: 'DRAIN_006', name: 'Malleswaram Circle Drain', zone: 'North Zone', deviceId: 'ESP32_006', lat: 13.0031, lng: 77.5643, baseLevel: 38, baseFlow: 14.1, baseRain: 20 },
  { id: 'DRAIN_007', name: 'Hebbal Flyover Outfall', zone: 'North Zone', deviceId: 'ESP32_007', lat: 13.0358, lng: 77.597, baseLevel: 63, baseFlow: 10.6, baseRain: 52 },
  { id: 'DRAIN_008', name: 'Ulsoor Market Underpass', zone: 'East Zone', deviceId: 'ESP32_008', lat: 12.9817, lng: 77.6209, baseLevel: 48, baseFlow: 11.9, baseRain: 34 },
  { id: 'DRAIN_009', name: 'Rajajinagar Sub-Channel', zone: 'West Zone', deviceId: 'ESP32_009', lat: 12.9982, lng: 77.553, baseLevel: 31, baseFlow: 15.8, baseRain: 15 },
  { id: 'DRAIN_010', name: 'Banashankari Ring Collector', zone: 'West Zone', deviceId: 'ESP32_010', lat: 12.9177, lng: 77.5736, baseLevel: 54, baseFlow: 9.7, baseRain: 40 },
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

class DrainSentryStore {
  private db: DatabaseSchema;

  constructor() {
    this.db = this.loadOrSeed();
  }

  private loadOrSeed(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.drain_sections) && parsed.drain_sections.length >= 10) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if file is unreadable
    }
    const seeded = this.createSeedDatabase();
    this.save(seeded);
    return seeded;
  }

  private save(data: DatabaseSchema = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      // Keep running in memory if filesystem is temporarily read-only
    }
  }

  private createSeedDatabase(): DatabaseSchema {
    const now = Date.now();
    const settings: SystemSettings = {
      ...DEFAULT_SETTINGS,
      lastUpdated: new Date(now).toISOString(),
    };

    const sensor_readings: SensorReading[] = [];
    let nextReadingId = 1;

    const drain_sections: DrainSection[] = [];
    const sensor_health: SensorHealthRecord[] = [];
    const alerts: AlertRecord[] = [];
    let nextAlertSeq = 1;

    for (const seed of SEED_DRAINS) {
      // Seed 14 historical readings (every 15 minutes over the past ~3.5 hours)
      const drainReadings: SensorReading[] = [];
      for (let i = 13; i >= 0; i--) {
        const ts = new Date(now - i * 15 * 60 * 1000).toISOString();
        const progress = (13 - i) / 13; // 0 -> 1
        let lvl = seed.baseLevel;
        let flow = seed.baseFlow;
        let rain = seed.baseRain;

        if (seed.id === 'DRAIN_003') {
          // Gradual suspected blockage buildup
          lvl = seed.baseLevel - 24 + progress * 24 + Math.sin(i * 1.1) * 1.8;
          flow = seed.baseFlow + 7.2 - progress * 7.2 + Math.cos(i * 0.9) * 0.5;
          rain = seed.baseRain - 22 + progress * 22;
        } else if (seed.id === 'DRAIN_004') {
          // Critical water level + heavy rainfall + restricted flow
          lvl = seed.baseLevel - 32 + progress * 32 + Math.sin(i) * 1.5;
          flow = seed.baseFlow + 8.5 - progress * 8.5 + Math.cos(i) * 0.4;
          rain = seed.baseRain - 30 + progress * 30;
        } else if (seed.id === 'DRAIN_007') {
          // Elevated due to moderate/heavy rain, still flowing
          lvl = seed.baseLevel - 16 + progress * 16 + Math.sin(i) * 2;
          flow = seed.baseFlow + 1.8 - progress * 1.2;
          rain = seed.baseRain - 18 + progress * 18;
        } else {
          lvl = seed.baseLevel + Math.sin(i * 0.8 + seed.lat * 100) * 4.5;
          flow = seed.baseFlow + Math.cos(i * 0.7 + seed.lng * 100) * 1.4;
          rain = seed.baseRain + Math.sin(i * 0.5) * 6;
        }

        const r: SensorReading = {
          id: nextReadingId++,
          drainId: seed.id,
          deviceId: seed.deviceId,
          waterLevel: round1(clamp(lvl, 5, 99)),
          waterFlow: round1(clamp(flow, 0.5, 28)),
          rainfall: round1(clamp(rain, 0, 100)),
          source: 'simulation',
          isValid: true,
          validationNote: null,
          recordedAt: ts,
        };
        drainReadings.push(r);
        sensor_readings.push(r);
      }

      const latest = drainReadings[drainReadings.length - 1];
      const prev = drainReadings[drainReadings.length - 2];

      const health = evaluateSensorHealth(
        seed.id,
        seed.name,
        seed.deviceId,
        drainReadings,
        latest.recordedAt,
        settings,
        false
      );
      sensor_health.push(health);

      const blockage = evaluateBlockage(
        latest.waterLevel,
        latest.waterFlow,
        latest.rainfall,
        drainReadings,
        health.status,
        settings
      );

      const risk = evaluateFloodRisk(
        latest.waterLevel,
        prev.waterLevel,
        latest.waterFlow,
        latest.rainfall,
        blockage.suspectedBlockage,
        health.status,
        settings
      );

      drain_sections.push({
        id: seed.id,
        name: seed.name,
        zone: seed.zone,
        deviceId: seed.deviceId,
        lat: seed.lat,
        lng: seed.lng,
        waterLevel: latest.waterLevel,
        previousWaterLevel: prev.waterLevel,
        waterFlow: latest.waterFlow,
        previousWaterFlow: prev.waterFlow,
        rainfall: latest.rainfall,
        rainfallStatus: getRainfallStatus(latest.rainfall),
        connectionStatus: health.status,
        lastUpdated: latest.recordedAt,
        condition: blockage.condition,
        suspectedBlockage: blockage.suspectedBlockage,
        blockageConfidence: blockage.confidence,
        blockageReasons: blockage.reasons,
        blockageSummary: blockage.summary,
        floodRiskLevel: risk.level,
        floodRiskScore: risk.score,
        floodRiskExplanation: risk.explanation,
        dataSource: 'simulation',
        activeScenario: seed.id === 'DRAIN_004' ? 'critical_water_level' : seed.id === 'DRAIN_003' ? 'possible_blockage' : 'normal',
        inspectionPriority: 1,
        suggestedAction: blockage.suggestedAction,
      });
    }

    this.rankPriorities(drain_sections);

    // Seed initial alerts matching real computed states
    for (const drain of drain_sections) {
      if (drain.id === 'DRAIN_004') {
        alerts.push({
          id: `ALT_${String(nextAlertSeq++).padStart(4, '0')}`,
          drainId: drain.id,
          drainName: drain.name,
          title: 'Critical Water Level & Suspected Blockage',
          category: 'Critical Water Level',
          severity: 'Critical',
          explanation: drain.floodRiskExplanation,
          recommendedAction: drain.suggestedAction,
          isRead: false,
          status: 'Active',
          source: 'simulation',
          createdAt: new Date(now - 6 * 60 * 1000).toISOString(),
        });
      }
      if (drain.id === 'DRAIN_003') {
        alerts.push({
          id: `ALT_${String(nextAlertSeq++).padStart(4, '0')}`,
          drainId: drain.id,
          drainName: drain.name,
          title: 'Suspected Blockage Requiring Inspection',
          category: 'Possible Blockage',
          severity: 'Warning',
          explanation: drain.blockageSummary,
          recommendedAction: 'Schedule visual grate check to confirm whether debris is reducing outflow.',
          isRead: false,
          status: 'Active',
          source: 'simulation',
          createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
        });
      }
      if (drain.id === 'DRAIN_007') {
        alerts.push({
          id: `ALT_${String(nextAlertSeq++).padStart(4, '0')}`,
          drainId: drain.id,
          drainName: drain.name,
          title: 'Elevated Water Level During Rainfall',
          category: 'Increasing Flood Risk',
          severity: 'Warning',
          explanation: drain.floodRiskExplanation,
          recommendedAction: 'Monitor next telemetry interval and keep inspection team on standby.',
          isRead: true,
          status: 'Acknowledged',
          source: 'simulation',
          createdAt: new Date(now - 28 * 60 * 1000).toISOString(),
        });
      }
    }

    const maintenance_tasks: MaintenanceTask[] = [
      {
        id: 'MT_0001',
        drainId: 'DRAIN_004',
        drainName: 'Koramangala Tank Feeder',
        issueTitle: 'Urgent Inlet Grate Inspection',
        description: 'High water level (84%) paired with restricted outflow (3.4 L/min) during heavy rainfall.',
        priority: 'Urgent',
        status: 'Assigned',
        assignedWorker: 'Team C - South Outfall Unit',
        inspectionNotes: 'Awaiting safe daylight access once surface runoff stabilizes.',
        beforeWaterLevel: 84,
        beforeWaterFlow: 3.4,
        beforeRainfall: 74,
        afterWaterLevel: null,
        afterWaterFlow: null,
        afterRainfall: null,
        outcomeSummary: '',
        createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
        updatedAt: new Date(now - 12 * 60 * 1000).toISOString(),
        completedAt: null,
      },
      {
        id: 'MT_0002',
        drainId: 'DRAIN_003',
        drainName: 'Indiranagar 100ft Channel',
        issueTitle: 'Check for Silt / Plastic Accumulation',
        description: 'Suspected blockage signal triggered by rising level and falling flow rate.',
        priority: 'High',
        status: 'Pending',
        assignedWorker: 'Unassigned',
        inspectionNotes: '',
        beforeWaterLevel: 71,
        beforeWaterFlow: 4.8,
        beforeRainfall: 58,
        afterWaterLevel: null,
        afterWaterFlow: null,
        afterRainfall: null,
        outcomeSummary: '',
        createdAt: new Date(now - 90 * 60 * 1000).toISOString(),
        updatedAt: new Date(now - 90 * 60 * 1000).toISOString(),
        completedAt: null,
      },
      {
        id: 'MT_0003',
        drainId: 'DRAIN_002',
        drainName: 'Residency Cross Culvert',
        issueTitle: 'Routine Silt Removal & Flow Check',
        description: 'Pre-monsoon demonstration clearing completed successfully.',
        priority: 'Medium',
        status: 'Completed',
        assignedWorker: 'Team B - Central Conduit Crew',
        inspectionNotes: 'Cleared minor leaf litter around tabletop demonstration grate.',
        beforeWaterLevel: 68.5,
        beforeWaterFlow: 6.1,
        beforeRainfall: 42,
        afterWaterLevel: 42.0,
        afterWaterFlow: 13.8,
        afterRainfall: 25,
        outcomeSummary: 'Water level dropped 26.5% and flow improved +7.7 L/min after clearing.',
        createdAt: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
      },
    ];

    const maintenance_history: MaintenanceHistoryRecord[] = [
      {
        id: 'MH_0001',
        taskId: 'MT_0003',
        drainId: 'DRAIN_002',
        drainName: 'Residency Cross Culvert',
        worker: 'Team B - Central Conduit Crew',
        actionSummary: 'Cleared minor leaf litter around inlet grate and flushed channel.',
        beforeWaterLevel: 68.5,
        beforeWaterFlow: 6.1,
        afterWaterLevel: 42.0,
        afterWaterFlow: 13.8,
        levelDelta: -26.5,
        flowDelta: 7.7,
        verifiedImproved: true,
        completedAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
      },
    ];

    return {
      drain_sections,
      sensor_readings,
      alerts,
      maintenance_tasks,
      maintenance_history,
      sensor_health,
      system_settings: settings,
      forced_offline_ids: [],
      nextReadingId,
      nextAlertSeq,
      nextTaskSeq: 4,
      nextHistorySeq: 2,
    };
  }

  private rankPriorities(drains: DrainSection[]): void {
    const sorted = [...drains].sort((a, b) => {
      if (b.floodRiskScore !== a.floodRiskScore) return b.floodRiskScore - a.floodRiskScore;
      if (a.suspectedBlockage !== b.suspectedBlockage) return a.suspectedBlockage ? -1 : 1;
      return b.waterLevel - a.waterLevel;
    });
    sorted.forEach((d, idx) => {
      const target = drains.find((x) => x.id === d.id);
      if (target) target.inspectionPriority = idx + 1;
    });
  }

  private pushAlertIfNeeded(
    drain: DrainSection,
    category: AlertCategory,
    severity: AlertSeverity,
    title: string,
    explanation: string,
    recommendedAction: string
  ): void {
    // Avoid spamming duplicate active alerts for the same drain + category within last 30s
    const cutoff = Date.now() - 30 * 1000;
    const exists = this.db.alerts.find(
      (a) =>
        a.drainId === drain.id &&
        a.category === category &&
        a.status !== 'Resolved' &&
        Date.parse(a.createdAt) >= cutoff
    );
    if (exists) return;

    const record: AlertRecord = {
      id: `ALT_${String(this.db.nextAlertSeq++).padStart(4, '0')}`,
      drainId: drain.id,
      drainName: drain.name,
      title,
      category,
      severity,
      explanation,
      recommendedAction,
      isRead: false,
      status: 'Active',
      source: drain.dataSource,
      createdAt: new Date().toISOString(),
    };
    this.db.alerts.unshift(record);
    if (this.db.alerts.length > 150) {
      this.db.alerts = this.db.alerts.slice(0, 150);
    }
  }

  private recomputeDrain(
    drain: DrainSection,
    source: OperatingMode,
    activeScenario: ScenarioKey | 'live_hardware',
    generateAlerts: boolean
  ): void {
    const drainReadings = this.db.sensor_readings.filter((r) => r.drainId === drain.id);
    const forcedOffline = this.db.forced_offline_ids.includes(drain.id);
    const health = evaluateSensorHealth(
      drain.id,
      drain.name,
      drain.deviceId,
      drainReadings,
      drain.lastUpdated,
      this.db.system_settings,
      forcedOffline
    );

    const hIdx = this.db.sensor_health.findIndex((h) => h.drainId === drain.id);
    if (hIdx >= 0) this.db.sensor_health[hIdx] = health;
    else this.db.sensor_health.push(health);

    const blockage = evaluateBlockage(
      drain.waterLevel,
      drain.waterFlow,
      drain.rainfall,
      drainReadings,
      health.status,
      this.db.system_settings
    );

    const risk = evaluateFloodRisk(
      drain.waterLevel,
      drain.previousWaterLevel,
      drain.waterFlow,
      drain.rainfall,
      blockage.suspectedBlockage,
      health.status,
      this.db.system_settings
    );

    drain.connectionStatus = health.status;
    drain.rainfallStatus = getRainfallStatus(drain.rainfall);
    drain.condition = blockage.condition;
    drain.suspectedBlockage = blockage.suspectedBlockage;
    drain.blockageConfidence = blockage.confidence;
    drain.blockageReasons = blockage.reasons;
    drain.blockageSummary = blockage.summary;
    drain.floodRiskLevel = risk.level;
    drain.floodRiskScore = risk.score;
    drain.floodRiskExplanation = risk.explanation;
    drain.suggestedAction = blockage.suggestedAction;
    drain.dataSource = source;
    drain.activeScenario = activeScenario;

    if (generateAlerts) {
      if (health.status === 'Offline') {
        this.pushAlertIfNeeded(
          drain,
          'Sensor Disconnection',
          'Warning',
          'Sensor Node Offline',
          health.issues[0] || 'No recent reading received from sensor node.',
          health.recommendedCheck
        );
      } else {
        if (drain.waterLevel >= this.db.system_settings.criticalWaterLevelPct) {
          this.pushAlertIfNeeded(
            drain,
            'Critical Water Level',
            'Critical',
            'Critical Water Level Reached',
            `Water level reached ${drain.waterLevel.toFixed(0)}%, above the illustrative critical threshold (${this.db.system_settings.criticalWaterLevelPct}%).`,
            drain.suggestedAction
          );
        }
        if (drain.suspectedBlockage) {
          this.pushAlertIfNeeded(
            drain,
            'Possible Blockage',
            drain.condition === 'RED' ? 'Critical' : 'Warning',
            'Suspected Blockage Requiring Inspection',
            drain.blockageSummary,
            'Inspect grate inlet and downstream channel to verify whether debris is restricting flow.'
          );
        } else if (risk.level === 'High Risk' || risk.level === 'Critical Risk') {
          this.pushAlertIfNeeded(
            drain,
            'Increasing Flood Risk',
            risk.level === 'Critical Risk' ? 'Critical' : 'Warning',
            `${risk.level} Estimated`,
            risk.explanation,
            'Keep inspection team on standby and monitor rainfall trend.'
          );
        }
        if (drain.waterFlow <= this.db.system_settings.lowFlowThresholdLpm && !drain.suspectedBlockage) {
          this.pushAlertIfNeeded(
            drain,
            'Low Water Flow',
            'Info',
            'Low Water Flow Observed',
            `Flow measured at ${drain.waterFlow.toFixed(1)} L/min, below illustrative threshold (${this.db.system_settings.lowFlowThresholdLpm} L/min).`,
            'Verify whether channel is simply dry or partially obstructed.'
          );
        }
      }
    }
  }

  public getDashboard(): DashboardPayload {
    this.rankPriorities(this.db.drain_sections);
    const drains = this.db.drain_sections;
    const activeAlerts = this.db.alerts.filter((a) => a.status !== 'Resolved');

    // Compute averaged network series from the latest 14 distinct time buckets
    const buckets: Array<{ label: string; levels: number[]; flows: number[]; rains: number[] }> = [];
    const byDrain = new Map<string, SensorReading[]>();
    for (const r of this.db.sensor_readings) {
      if (!r.isValid) continue;
      const list = byDrain.get(r.drainId) || [];
      list.push(r);
      byDrain.set(r.drainId, list);
    }
    const maxLen = Math.min(
      14,
      Math.max(...Array.from(byDrain.values()).map((arr) => arr.length), 1)
    );
    for (let idx = maxLen - 1; idx >= 0; idx--) {
      const levels: number[] = [];
      const flows: number[] = [];
      const rains: number[] = [];
      let labelTime = '';
      for (const arr of byDrain.values()) {
        const item = arr[arr.length - 1 - idx];
        if (item) {
          levels.push(item.waterLevel);
          flows.push(item.waterFlow);
          rains.push(item.rainfall);
          labelTime = new Date(item.recordedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
        }
      }
      buckets.push({
        label: labelTime || `T-${idx}`,
        levels,
        flows,
        rains,
      });
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? round1(arr.reduce((s, n) => s + n, 0) / arr.length) : 0;

    return {
      summary: {
        totalDrains: drains.length,
        normalSections: drains.filter((d) => d.condition === 'GREEN').length,
        warningSections: drains.filter((d) => d.condition === 'YELLOW').length,
        criticalSections: drains.filter((d) => d.condition === 'RED').length,
        suspectedBlockages: drains.filter((d) => d.suspectedBlockage).length,
        activeAlerts: activeAlerts.length,
        unreadAlerts: activeAlerts.filter((a) => !a.isRead).length,
        sensorsOnline: this.db.sensor_health.filter((h) => h.status === 'Online').length,
        sensorsWarning: this.db.sensor_health.filter((h) => h.status === 'Warning').length,
        sensorsOffline: this.db.sensor_health.filter((h) => h.status === 'Offline').length,
        openMaintenanceTasks: this.db.maintenance_tasks.filter((t) => t.status !== 'Completed').length,
      },
      drains: [...drains],
      recentAlerts: this.db.alerts.slice(0, 8),
      priorityList: [...drains].sort((a, b) => a.inspectionPriority - b.inspectionPriority),
      networkSeries: {
        labels: buckets.map((b) => b.label),
        avgWaterLevel: buckets.map((b) => avg(b.levels)),
        avgWaterFlow: buckets.map((b) => avg(b.flows)),
        avgRainfall: buckets.map((b) => avg(b.rains)),
      },
      settings: this.db.system_settings,
      dataNotice:
        this.db.system_settings.operatingMode === 'simulation'
          ? 'Simulation Mode Active — readings, coordinates, and alerts are illustrative demonstration data.'
          : 'ESP32 Hardware Mode Active — awaiting or displaying live HTTP POST readings from /api/sensor-data.',
    };
  }

  public getDrains(): DrainSection[] {
    this.rankPriorities(this.db.drain_sections);
    return [...this.db.drain_sections];
  }

  public getDrainDetail(drainId: string): DrainDetailPayload | null {
    const drain = this.db.drain_sections.find((d) => d.id === drainId);
    if (!drain) return null;
    const readings = this.db.sensor_readings
      .filter((r) => r.drainId === drainId)
      .slice(-40);
    const alerts = this.db.alerts.filter((a) => a.drainId === drainId).slice(0, 20);
    const health =
      this.db.sensor_health.find((h) => h.drainId === drainId) ||
      evaluateSensorHealth(
        drain.id,
        drain.name,
        drain.deviceId,
        readings,
        drain.lastUpdated,
        this.db.system_settings,
        this.db.forced_offline_ids.includes(drain.id)
      );
    const maintenanceTasks = this.db.maintenance_tasks.filter((t) => t.drainId === drainId);
    return { drain, readings, alerts, health, maintenanceTasks };
  }

  public getSensorReadings(drainId?: string, limit = 120): SensorReading[] {
    const list = drainId
      ? this.db.sensor_readings.filter((r) => r.drainId === drainId)
      : this.db.sensor_readings;
    return list.slice(-clamp(limit, 1, 500));
  }

  public ingestSensorData(input: {
    drain_id: string;
    device_id?: string;
    water_level: number;
    water_flow: number;
    rainfall: number;
    source?: OperatingMode;
  }): { reading: SensorReading; drain: DrainSection; invalid: boolean } | { error: string } {
    const drain = this.db.drain_sections.find((d) => d.id === input.drain_id);
    if (!drain) {
      return { error: `Unknown drain_id '${input.drain_id}'.` };
    }

    const nowIso = new Date().toISOString();
    const wl = Number(input.water_level);
    const wf = Number(input.water_flow);
    const rf = Number(input.rainfall);

    const validationIssues: string[] = [];
    if (!Number.isFinite(wl) || wl < 0 || wl > 100) validationIssues.push('water_level out of 0-100% range');
    if (!Number.isFinite(wf) || wf < 0 || wf > 120) validationIssues.push('water_flow out of 0-120 L/min range');
    if (!Number.isFinite(rf) || rf < 0 || rf > 100) validationIssues.push('rainfall out of 0-100% range');

    const isValid = validationIssues.length === 0;
    const source: OperatingMode = input.source || 'hardware';

    const reading: SensorReading = {
      id: this.db.nextReadingId++,
      drainId: drain.id,
      deviceId: input.device_id ? String(input.device_id).slice(0, 40) : drain.deviceId,
      waterLevel: Number.isFinite(wl) ? round1(wl) : -1,
      waterFlow: Number.isFinite(wf) ? round1(wf) : -1,
      rainfall: Number.isFinite(rf) ? round1(rf) : -1,
      source,
      isValid,
      validationNote: isValid ? null : validationIssues.join('; '),
      recordedAt: nowIso,
    };

    this.db.sensor_readings.push(reading);
    if (this.db.sensor_readings.length > 800) {
      this.db.sensor_readings = this.db.sensor_readings.slice(-800);
    }

    // Clear forced offline state when live data arrives
    this.db.forced_offline_ids = this.db.forced_offline_ids.filter((id) => id !== drain.id);

    if (!isValid) {
      drain.lastUpdated = nowIso;
      if (input.device_id) drain.deviceId = String(input.device_id).slice(0, 40);
      this.recomputeDrain(drain, source, source === 'hardware' ? 'live_hardware' : drain.activeScenario, false);
      this.pushAlertIfNeeded(
        drain,
        'Invalid Sensor Reading',
        'Warning',
        'Invalid Sensor Payload Received',
        `Incoming payload flagged: ${validationIssues.join('; ')}. Not interpreted as physical blockage.`,
        'Inspect ultrasonic echo wiring, flow sensor pulse count, and calibration constants.'
      );
      this.save();
      return { reading, drain: { ...drain }, invalid: true };
    }

    drain.previousWaterLevel = drain.waterLevel;
    drain.previousWaterFlow = drain.waterFlow;
    drain.waterLevel = reading.waterLevel;
    drain.waterFlow = reading.waterFlow;
    drain.rainfall = reading.rainfall;
    drain.lastUpdated = nowIso;
    if (input.device_id) drain.deviceId = String(input.device_id).slice(0, 40);

    this.recomputeDrain(drain, source, source === 'hardware' ? 'live_hardware' : drain.activeScenario, true);
    this.rankPriorities(this.db.drain_sections);
    this.save();

    return { reading, drain: { ...drain }, invalid: false };
  }

  public getAlerts(severity?: string, unreadOnly?: boolean): AlertRecord[] {
    let list = [...this.db.alerts];
    if (severity && severity !== 'all') {
      list = list.filter((a) => a.severity.toLowerCase() === severity.toLowerCase());
    }
    if (unreadOnly) {
      list = list.filter((a) => !a.isRead);
    }
    return list;
  }

  public markAlertRead(alertId: string): AlertRecord | null {
    const alert = this.db.alerts.find((a) => a.id === alertId);
    if (!alert) return null;
    alert.isRead = true;
    if (alert.status === 'Active') alert.status = 'Acknowledged';
    this.save();
    return { ...alert };
  }

  public markAllAlertsRead(): number {
    let count = 0;
    for (const a of this.db.alerts) {
      if (!a.isRead) {
        a.isRead = true;
        if (a.status === 'Active') a.status = 'Acknowledged';
        count++;
      }
    }
    this.save();
    return count;
  }

  public getSensorHealth(): SensorHealthRecord[] {
    return [...this.db.sensor_health];
  }

  public getFloodRisk(): DrainSection[] {
    this.rankPriorities(this.db.drain_sections);
    return [...this.db.drain_sections].sort((a, b) => b.floodRiskScore - a.floodRiskScore);
  }

  public getMaintenanceTasks(): MaintenanceTask[] {
    return [...this.db.maintenance_tasks].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  public getMaintenanceHistory(): MaintenanceHistoryRecord[] {
    return [...this.db.maintenance_history].sort(
      (a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)
    );
  }

  public createMaintenanceTask(input: {
    drainId: string;
    issueTitle: string;
    description: string;
    priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    assignedWorker: string;
  }): MaintenanceTask | { error: string } {
    const drain = this.db.drain_sections.find((d) => d.id === input.drainId);
    if (!drain) return { error: 'Selected drain section was not found.' };
    if (!input.issueTitle.trim()) return { error: 'Task title is required.' };

    const nowIso = new Date().toISOString();
    const task: MaintenanceTask = {
      id: `MT_${String(this.db.nextTaskSeq++).padStart(4, '0')}`,
      drainId: drain.id,
      drainName: drain.name,
      issueTitle: input.issueTitle.trim().slice(0, 120),
      description: (input.description || drain.blockageSummary).trim().slice(0, 400),
      priority: input.priority || 'Medium',
      status: input.assignedWorker && input.assignedWorker !== 'Unassigned' ? 'Assigned' : 'Pending',
      assignedWorker: input.assignedWorker || 'Unassigned',
      inspectionNotes: '',
      beforeWaterLevel: drain.waterLevel,
      beforeWaterFlow: drain.waterFlow,
      beforeRainfall: drain.rainfall,
      afterWaterLevel: null,
      afterWaterFlow: null,
      afterRainfall: null,
      outcomeSummary: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };
    this.db.maintenance_tasks.unshift(task);
    this.save();
    return task;
  }

  public updateMaintenanceTask(
    taskId: string,
    patch: {
      status?: MaintenanceStatus;
      assignedWorker?: string;
      inspectionNotes?: string;
      priority?: 'Low' | 'Medium' | 'High' | 'Urgent';
      simulateImprovement?: boolean;
    }
  ): MaintenanceTask | null {
    const task = this.db.maintenance_tasks.find((t) => t.id === taskId);
    if (!task) return null;

    const drain = this.db.drain_sections.find((d) => d.id === task.drainId);
    const nowIso = new Date().toISOString();

    if (patch.assignedWorker !== undefined) task.assignedWorker = patch.assignedWorker;
    if (patch.inspectionNotes !== undefined) task.inspectionNotes = patch.inspectionNotes.slice(0, 600);
    if (patch.priority !== undefined) task.priority = patch.priority;

    if (patch.status !== undefined) {
      const wasCompleted = task.status === 'Completed';
      task.status = patch.status;

      if (patch.status === 'Completed' && !wasCompleted && drain) {
        if (patch.simulateImprovement) {
          // Simulate verified recovery for tabletop/software demonstration
          const newLevel = round1(clamp(Math.min(drain.waterLevel - 28, 34), 18, 45));
          const newFlow = round1(clamp(Math.max(drain.waterFlow + 8.5, 13.5), 11, 20));
          drain.previousWaterLevel = drain.waterLevel;
          drain.previousWaterFlow = drain.waterFlow;
          drain.waterLevel = newLevel;
          drain.waterFlow = newFlow;
          drain.lastUpdated = nowIso;
          this.db.sensor_readings.push({
            id: this.db.nextReadingId++,
            drainId: drain.id,
            deviceId: drain.deviceId,
            waterLevel: newLevel,
            waterFlow: newFlow,
            rainfall: drain.rainfall,
            source: this.db.system_settings.operatingMode,
            isValid: true,
            validationNote: 'Post-maintenance verification reading',
            recordedAt: nowIso,
          });
          this.recomputeDrain(drain, this.db.system_settings.operatingMode, 'maintenance_completed', false);
          this.rankPriorities(this.db.drain_sections);
        }

        task.afterWaterLevel = drain.waterLevel;
        task.afterWaterFlow = drain.waterFlow;
        task.afterRainfall = drain.rainfall;
        task.completedAt = nowIso;

        const levelDelta = round1(drain.waterLevel - task.beforeWaterLevel);
        const flowDelta = round1(drain.waterFlow - task.beforeWaterFlow);
        const improved = levelDelta < -3 || flowDelta > 1.5;

        task.outcomeSummary = improved
          ? `Condition improved: level ${levelDelta > 0 ? '+' : ''}${levelDelta}%, flow ${flowDelta > 0 ? '+' : ''}${flowDelta} L/min.`
          : `Inspection logged: level ${levelDelta > 0 ? '+' : ''}${levelDelta}%, flow ${flowDelta > 0 ? '+' : ''}${flowDelta} L/min. Continue monitoring.`;

        this.db.maintenance_history.unshift({
          id: `MH_${String(this.db.nextHistorySeq++).padStart(4, '0')}`,
          taskId: task.id,
          drainId: drain.id,
          drainName: drain.name,
          worker: task.assignedWorker,
          actionSummary: task.inspectionNotes || task.issueTitle,
          beforeWaterLevel: task.beforeWaterLevel,
          beforeWaterFlow: task.beforeWaterFlow,
          afterWaterLevel: drain.waterLevel,
          afterWaterFlow: drain.waterFlow,
          levelDelta,
          flowDelta,
          verifiedImproved: improved,
          completedAt: nowIso,
        });

        // Mark related active alerts for this drain as resolved if condition is GREEN
        if (drain.condition === 'GREEN') {
          for (const a of this.db.alerts) {
            if (a.drainId === drain.id && a.status !== 'Resolved') {
              a.status = 'Resolved';
              a.isRead = true;
            }
          }
        }
      }
    }

    task.updatedAt = nowIso;
    this.save();
    return { ...task };
  }

  public getSettings(): SystemSettings {
    return { ...this.db.system_settings };
  }

  public updateSettings(patch: Partial<SystemSettings>): SystemSettings {
    const s = this.db.system_settings;
    if (patch.operatingMode === 'simulation' || patch.operatingMode === 'hardware') {
      s.operatingMode = patch.operatingMode;
    }
    if (typeof patch.autoSimulate === 'boolean') s.autoSimulate = patch.autoSimulate;
    if (Number.isFinite(patch.simulationIntervalSeconds)) {
      s.simulationIntervalSeconds = clamp(Math.round(Number(patch.simulationIntervalSeconds)), 3, 60);
    }
    if (Number.isFinite(patch.warningWaterLevelPct)) {
      s.warningWaterLevelPct = clamp(Number(patch.warningWaterLevelPct), 25, 85);
    }
    if (Number.isFinite(patch.criticalWaterLevelPct)) {
      s.criticalWaterLevelPct = clamp(Number(patch.criticalWaterLevelPct), s.warningWaterLevelPct + 5, 98);
    }
    if (Number.isFinite(patch.lowFlowThresholdLpm)) {
      s.lowFlowThresholdLpm = clamp(Number(patch.lowFlowThresholdLpm), 0.5, 25);
    }
    if (Number.isFinite(patch.heavyRainfallPct)) {
      s.heavyRainfallPct = clamp(Number(patch.heavyRainfallPct), 30, 95);
    }
    if (Number.isFinite(patch.risingLevelDeltaPct)) {
      s.risingLevelDeltaPct = clamp(Number(patch.risingLevelDeltaPct), 2, 30);
    }
    if (Number.isFinite(patch.flowDropDeltaLpm)) {
      s.flowDropDeltaLpm = clamp(Number(patch.flowDropDeltaLpm), 0.5, 15);
    }
    if (Number.isFinite(patch.sustainedHighLevelCount)) {
      s.sustainedHighLevelCount = clamp(Math.round(Number(patch.sustainedHighLevelCount)), 2, 10);
    }
    if (Number.isFinite(patch.suddenChangeDeltaPct)) {
      s.suddenChangeDeltaPct = clamp(Number(patch.suddenChangeDeltaPct), 5, 45);
    }
    if (Number.isFinite(patch.offlineTimeoutMinutes)) {
      s.offlineTimeoutMinutes = clamp(Math.round(Number(patch.offlineTimeoutMinutes)), 2, 120);
    }
    if (Number.isFinite(patch.constantReadingLimit)) {
      s.constantReadingLimit = clamp(Math.round(Number(patch.constantReadingLimit)), 3, 15);
    }
    s.lastUpdated = new Date().toISOString();

    for (const d of this.db.drain_sections) {
      this.recomputeDrain(d, s.operatingMode, d.activeScenario, false);
    }
    this.rankPriorities(this.db.drain_sections);
    this.save();
    return { ...s };
  }

  public triggerScenario(scenario: ScenarioKey, targetDrainId?: string): DashboardPayload {
    const nowIso = new Date().toISOString();
    this.db.system_settings.operatingMode = 'simulation';
    this.db.system_settings.activeGlobalScenario = scenario;
    this.db.system_settings.lastUpdated = nowIso;

    const targetId = targetDrainId || 'DRAIN_003';

    for (const drain of this.db.drain_sections) {
      const isTarget = drain.id === targetId || (scenario === 'critical_water_level' && drain.id === 'DRAIN_004');
      drain.previousWaterLevel = drain.waterLevel;
      drain.previousWaterFlow = drain.waterFlow;

      if (scenario === 'normal') {
        this.db.forced_offline_ids = [];
        const base = SEED_DRAINS.find((s) => s.id === drain.id);
        drain.waterLevel = round1(clamp((base ? Math.min(base.baseLevel, 44) : 34) + (Math.random() - 0.5) * 6, 18, 48));
        drain.waterFlow = round1(clamp(14.5 + (Math.random() - 0.5) * 3.5, 11, 19));
        drain.rainfall = round1(clamp(18 + (Math.random() - 0.5) * 10, 5, 32));
        drain.lastUpdated = nowIso;
      } else if (scenario === 'heavy_rainfall') {
        this.db.forced_offline_ids = [];
        drain.rainfall = round1(clamp(72 + Math.random() * 22, 68, 96));
        drain.waterLevel = round1(clamp(drain.waterLevel + 14 + Math.random() * 8, 52, 86));
        drain.waterFlow = round1(clamp(drain.id === 'DRAIN_004' ? 4.2 : 11.5 + Math.random() * 4.5, 4, 18));
        drain.lastUpdated = nowIso;
      } else if (scenario === 'possible_blockage') {
        if (isTarget || drain.id === 'DRAIN_008') {
          drain.waterLevel = round1(clamp(Math.max(drain.waterLevel + 19, 72), 68, 79));
          drain.waterFlow = round1(clamp(3.1 + Math.random() * 1.4, 2.1, 4.9));
          drain.rainfall = round1(clamp(Math.max(drain.rainfall, 58), 45, 78));
          drain.lastUpdated = nowIso;
        }
      } else if (scenario === 'critical_water_level') {
        if (isTarget) {
          drain.waterLevel = round1(clamp(87 + Math.random() * 8, 84, 96));
          drain.waterFlow = round1(clamp(2.4 + Math.random() * 1.5, 1.5, 4.2));
          drain.rainfall = round1(clamp(78 + Math.random() * 15, 72, 95));
          drain.lastUpdated = nowIso;
        }
      } else if (scenario === 'sensor_failure') {
        if (drain.id === 'DRAIN_006') {
          if (!this.db.forced_offline_ids.includes(drain.id)) {
            this.db.forced_offline_ids.push(drain.id);
          }
          drain.lastUpdated = new Date(Date.now() - 28 * 60 * 1000).toISOString();
        } else if (drain.id === 'DRAIN_009') {
          // Record an invalid out-of-range sample
          this.db.sensor_readings.push({
            id: this.db.nextReadingId++,
            drainId: drain.id,
            deviceId: drain.deviceId,
            waterLevel: -99,
            waterFlow: 999,
            rainfall: 140,
            source: 'simulation',
            isValid: false,
            validationNote: 'Simulated sensor wiring fault: values out of physical range',
            recordedAt: nowIso,
          });
          drain.lastUpdated = nowIso;
          this.pushAlertIfNeeded(
            drain,
            'Invalid Sensor Reading',
            'Warning',
            'Invalid Sensor Reading Flagged',
            'Received out-of-range simulated telemetry (-99%, 999 L/min). Flagged as sensor fault, not blockage.',
            'Inspect ultrasonic sensor echo voltage divider and flow turbine cable.'
          );
        }
      } else if (scenario === 'maintenance_completed') {
        this.db.forced_offline_ids = [];
        if (drain.condition !== 'GREEN' || drain.suspectedBlockage) {
          drain.waterLevel = round1(clamp(28 + Math.random() * 10, 22, 42));
          drain.waterFlow = round1(clamp(14.8 + Math.random() * 3.2, 12, 19));
          drain.rainfall = round1(Math.min(drain.rainfall, 30));
          drain.lastUpdated = nowIso;
        }
        // Resolve active alerts cleanly
        for (const a of this.db.alerts) {
          if (a.status !== 'Resolved' && a.category !== 'Sensor Disconnection') {
            a.status = 'Resolved';
            a.isRead = true;
          }
        }
      }

      if (!this.db.forced_offline_ids.includes(drain.id)) {
        this.db.sensor_readings.push({
          id: this.db.nextReadingId++,
          drainId: drain.id,
          deviceId: drain.deviceId,
          waterLevel: drain.waterLevel,
          waterFlow: drain.waterFlow,
          rainfall: drain.rainfall,
          source: 'simulation',
          isValid: true,
          validationNote: `Scenario: ${scenario}`,
          recordedAt: drain.lastUpdated,
        });
      }

      this.recomputeDrain(drain, 'simulation', scenario, true);
    }

    if (this.db.sensor_readings.length > 800) {
      this.db.sensor_readings = this.db.sensor_readings.slice(-800);
    }

    this.rankPriorities(this.db.drain_sections);
    this.save();
    return this.getDashboard();
  }

  public tickSimulation(): DashboardPayload {
    if (this.db.system_settings.operatingMode !== 'simulation') {
      return this.getDashboard();
    }
    const nowIso = new Date().toISOString();
    for (const drain of this.db.drain_sections) {
      if (this.db.forced_offline_ids.includes(drain.id)) {
        this.recomputeDrain(drain, 'simulation', drain.activeScenario, false);
        continue;
      }
      drain.previousWaterLevel = drain.waterLevel;
      drain.previousWaterFlow = drain.waterFlow;

      const levelJitter = (Math.random() - 0.48) * 3.6;
      const flowJitter = (Math.random() - 0.5) * 1.1;
      const rainJitter = (Math.random() - 0.5) * 4.0;

      drain.waterLevel = round1(clamp(drain.waterLevel + levelJitter, 12, 97));
      drain.waterFlow = round1(clamp(drain.waterFlow + flowJitter, 1.5, 22));
      drain.rainfall = round1(clamp(drain.rainfall + rainJitter, 0, 98));
      drain.lastUpdated = nowIso;

      this.db.sensor_readings.push({
        id: this.db.nextReadingId++,
        drainId: drain.id,
        deviceId: drain.deviceId,
        waterLevel: drain.waterLevel,
        waterFlow: drain.waterFlow,
        rainfall: drain.rainfall,
        source: 'simulation',
        isValid: true,
        validationNote: null,
        recordedAt: nowIso,
      });

      this.recomputeDrain(drain, 'simulation', drain.activeScenario, true);
    }

    if (this.db.sensor_readings.length > 800) {
      this.db.sensor_readings = this.db.sensor_readings.slice(-800);
    }

    this.rankPriorities(this.db.drain_sections);
    this.save();
    return this.getDashboard();
  }

  public getReports(): ReportsPayload {
    const validReadings = this.db.sensor_readings.filter((r) => r.isValid);
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const dailyReadings = validReadings.filter((r) => Date.parse(r.recordedAt) >= dayAgo);
    const pool = dailyReadings.length > 0 ? dailyReadings : validReadings;

    const avg = (nums: number[]) =>
      nums.length > 0 ? round1(nums.reduce((s, n) => s + n, 0) / nums.length) : 0;

    return {
      generatedAt: new Date().toISOString(),
      operatingMode: this.db.system_settings.operatingMode,
      dailySummary: {
        readingsCount: pool.length,
        avgWaterLevel: avg(pool.map((r) => r.waterLevel)),
        peakWaterLevel: pool.length > 0 ? Math.max(...pool.map((r) => r.waterLevel)) : 0,
        avgWaterFlow: avg(pool.map((r) => r.waterFlow)),
        avgRainfall: avg(pool.map((r) => r.rainfall)),
        alertsGenerated: this.db.alerts.filter((a) => Date.parse(a.createdAt) >= dayAgo).length,
        suspectedBlockageEvents: this.db.alerts.filter(
          (a) => a.category === 'Possible Blockage'
        ).length,
      },
      weeklySummary: {
        totalReadings: this.db.sensor_readings.length,
        drainsMonitored: this.db.drain_sections.length,
        criticalAlerts: this.db.alerts.filter((a) => a.severity === 'Critical').length,
        warningAlerts: this.db.alerts.filter((a) => a.severity === 'Warning').length,
        completedTasks: this.db.maintenance_tasks.filter((t) => t.status === 'Completed').length,
        verifiedImprovements: this.db.maintenance_history.filter((h) => h.verifiedImproved).length,
      },
      suspectedBlockages: this.db.drain_sections.filter((d) => d.suspectedBlockage),
      criticalAlerts: this.db.alerts.filter((a) => a.severity === 'Critical'),
      maintenanceReports: this.getMaintenanceHistory(),
      drainSnapshots: [...this.db.drain_sections],
    };
  }

  public exportCsv(type: string): { filename: string; content: string } {
    const safeCell = (val: unknown): string => {
      let s = String(val ?? '');
      // Prevent CSV formula injection in spreadsheet tools
      if (/^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const toCsv = (headers: string[], rows: Array<Array<unknown>>) =>
      [headers.map(safeCell).join(','), ...rows.map((r) => r.map(safeCell).join(','))].join('\n');

    if (type === 'alerts') {
      return {
        filename: 'drainsentry_alerts.csv',
        content: toCsv(
          ['Alert ID', 'Drain ID', 'Drain Name', 'Severity', 'Category', 'Title', 'Status', 'Source', 'Created At', 'Explanation', 'Recommended Action'],
          this.db.alerts.map((a) => [
            a.id, a.drainId, a.drainName, a.severity, a.category, a.title, a.status, a.source, a.createdAt, a.explanation, a.recommendedAction,
          ])
        ),
      };
    }

    if (type === 'maintenance') {
      return {
        filename: 'drainsentry_maintenance_history.csv',
        content: toCsv(
          ['History ID', 'Task ID', 'Drain ID', 'Drain Name', 'Worker', 'Before Level (%)', 'After Level (%)', 'Before Flow (L/min)', 'After Flow (L/min)', 'Level Delta (%)', 'Flow Delta (L/min)', 'Verified Improved', 'Completed At', 'Notes'],
          this.db.maintenance_history.map((m) => [
            m.id, m.taskId, m.drainId, m.drainName, m.worker, m.beforeWaterLevel, m.afterWaterLevel, m.beforeWaterFlow, m.afterWaterFlow, m.levelDelta, m.flowDelta, m.verifiedImproved ? 'Yes' : 'No', m.completedAt, m.actionSummary,
          ])
        ),
      };
    }

    if (type === 'drains') {
      return {
        filename: 'drainsentry_sections_snapshot.csv',
        content: toCsv(
          ['Drain ID', 'Name', 'Zone', 'Device ID', 'Water Level (%)', 'Water Flow (L/min)', 'Rainfall (%)', 'Condition', 'Suspected Blockage', 'Flood Risk Level', 'Risk Score', 'Sensor Status', 'Data Source', 'Priority', 'Last Updated'],
          this.db.drain_sections.map((d) => [
            d.id, d.name, d.zone, d.deviceId, d.waterLevel, d.waterFlow, d.rainfall, d.condition, d.suspectedBlockage ? 'Yes' : 'No', d.floodRiskLevel, d.floodRiskScore, d.connectionStatus, d.dataSource, d.inspectionPriority, d.lastUpdated,
          ])
        ),
      };
    }

    return {
      filename: 'drainsentry_sensor_readings.csv',
      content: toCsv(
        ['Reading ID', 'Drain ID', 'Device ID', 'Water Level (%)', 'Water Flow (L/min)', 'Rainfall (%)', 'Source', 'Valid', 'Validation Note', 'Recorded At'],
        this.db.sensor_readings.map((r) => [
          r.id, r.drainId, r.deviceId, r.waterLevel, r.waterFlow, r.rainfall, r.source, r.isValid ? 'Yes' : 'No', r.validationNote || '', r.recordedAt,
        ])
      ),
    };
  }

  public resetDatabase(): DashboardPayload {
    this.db = this.createSeedDatabase();
    this.save();
    return this.getDashboard();
  }
}

export const store = new DrainSentryStore();
