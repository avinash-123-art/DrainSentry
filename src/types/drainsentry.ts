export type OperatingMode = 'simulation' | 'hardware';

export type DrainCondition = 'GREEN' | 'YELLOW' | 'RED';

export type FloodRiskLevel = 'Low Risk' | 'Moderate Risk' | 'High Risk' | 'Critical Risk';

export type SensorHealthStatus = 'Online' | 'Offline' | 'Warning';

export type RainfallStatus = 'Dry' | 'Light' | 'Moderate' | 'Heavy';

export type AlertSeverity = 'Info' | 'Warning' | 'Critical';

export type AlertCategory =
  | 'Possible Blockage'
  | 'Critical Water Level'
  | 'Increasing Flood Risk'
  | 'Low Water Flow'
  | 'Sensor Disconnection'
  | 'Invalid Sensor Reading';

export type MaintenanceStatus = 'Pending' | 'Assigned' | 'In Progress' | 'Completed';

export type ScenarioKey =
  | 'normal'
  | 'heavy_rainfall'
  | 'possible_blockage'
  | 'critical_water_level'
  | 'sensor_failure'
  | 'maintenance_completed';

export interface DrainSection {
  id: string;
  name: string;
  zone: string;
  deviceId: string;
  lat: number;
  lng: number;
  waterLevel: number; // percentage 0-100
  previousWaterLevel: number;
  waterFlow: number; // L/min
  previousWaterFlow: number;
  rainfall: number; // percentage 0-100
  rainfallStatus: RainfallStatus;
  connectionStatus: SensorHealthStatus;
  lastUpdated: string;
  condition: DrainCondition;
  suspectedBlockage: boolean;
  blockageConfidence: 'None' | 'Possible' | 'Likely';
  blockageReasons: string[];
  blockageSummary: string;
  floodRiskLevel: FloodRiskLevel;
  floodRiskScore: number; // 0-100 illustrative index
  floodRiskExplanation: string;
  dataSource: OperatingMode;
  activeScenario: ScenarioKey | 'live_hardware';
  inspectionPriority: number; // 1 = highest
  suggestedAction: string;
}

export interface SensorReading {
  id: number;
  drainId: string;
  deviceId: string;
  waterLevel: number;
  waterFlow: number;
  rainfall: number;
  source: OperatingMode;
  isValid: boolean;
  validationNote: string | null;
  recordedAt: string;
}

export interface AlertRecord {
  id: string;
  drainId: string;
  drainName: string;
  title: string;
  category: AlertCategory;
  severity: AlertSeverity;
  explanation: string;
  recommendedAction: string;
  isRead: boolean;
  status: 'Active' | 'Acknowledged' | 'Resolved';
  source: OperatingMode;
  createdAt: string;
}

export interface MaintenanceTask {
  id: string;
  drainId: string;
  drainName: string;
  issueTitle: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: MaintenanceStatus;
  assignedWorker: string;
  inspectionNotes: string;
  beforeWaterLevel: number;
  beforeWaterFlow: number;
  beforeRainfall: number;
  afterWaterLevel: number | null;
  afterWaterFlow: number | null;
  afterRainfall: number | null;
  outcomeSummary: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface MaintenanceHistoryRecord {
  id: string;
  taskId: string;
  drainId: string;
  drainName: string;
  worker: string;
  actionSummary: string;
  beforeWaterLevel: number;
  beforeWaterFlow: number;
  afterWaterLevel: number;
  afterWaterFlow: number;
  levelDelta: number;
  flowDelta: number;
  verifiedImproved: boolean;
  completedAt: string;
}

export interface SensorHealthRecord {
  drainId: string;
  drainName: string;
  deviceId: string;
  status: SensorHealthStatus;
  lastReadingAt: string;
  minutesSinceLastReading: number;
  missingReadingsCount: number;
  invalidReadingsCount: number;
  constantReadingsCount: number;
  issues: string[];
  recommendedCheck: string;
}

export interface SystemSettings {
  operatingMode: OperatingMode;
  autoSimulate: boolean;
  simulationIntervalSeconds: number;
  // Illustrative blockage & flood thresholds (require field calibration)
  warningWaterLevelPct: number;
  criticalWaterLevelPct: number;
  lowFlowThresholdLpm: number;
  heavyRainfallPct: number;
  risingLevelDeltaPct: number;
  flowDropDeltaLpm: number;
  sustainedHighLevelCount: number;
  suddenChangeDeltaPct: number;
  offlineTimeoutMinutes: number;
  constantReadingLimit: number;
  activeGlobalScenario: ScenarioKey;
  lastUpdated: string;
}

export interface DashboardSummary {
  totalDrains: number;
  normalSections: number;
  warningSections: number;
  criticalSections: number;
  suspectedBlockages: number;
  activeAlerts: number;
  unreadAlerts: number;
  sensorsOnline: number;
  sensorsWarning: number;
  sensorsOffline: number;
  openMaintenanceTasks: number;
}

export interface DashboardPayload {
  summary: DashboardSummary;
  drains: DrainSection[];
  recentAlerts: AlertRecord[];
  priorityList: DrainSection[];
  networkSeries: {
    labels: string[];
    avgWaterLevel: number[];
    avgWaterFlow: number[];
    avgRainfall: number[];
  };
  settings: SystemSettings;
  dataNotice: string;
}

export interface DrainDetailPayload {
  drain: DrainSection;
  readings: SensorReading[];
  alerts: AlertRecord[];
  health: SensorHealthRecord;
  maintenanceTasks: MaintenanceTask[];
}

export interface ReportsPayload {
  generatedAt: string;
  operatingMode: OperatingMode;
  dailySummary: {
    readingsCount: number;
    avgWaterLevel: number;
    peakWaterLevel: number;
    avgWaterFlow: number;
    avgRainfall: number;
    alertsGenerated: number;
    suspectedBlockageEvents: number;
  };
  weeklySummary: {
    totalReadings: number;
    drainsMonitored: number;
    criticalAlerts: number;
    warningAlerts: number;
    completedTasks: number;
    verifiedImprovements: number;
  };
  suspectedBlockages: DrainSection[];
  criticalAlerts: AlertRecord[];
  maintenanceReports: MaintenanceHistoryRecord[];
  drainSnapshots: DrainSection[];
}

export const SAMPLE_WORKERS = [
  'Team A - Zone North Inspection',
  'Team B - Central Conduit Crew',
  'Team C - South Outfall Unit',
  'Team D - Sensor Maintenance Tech',
  'Unassigned',
] as const;

export const SCENARIO_META: Record<
  ScenarioKey,
  { label: string; description: string }
> = {
  normal: {
    label: 'Normal Drainage',
    description: 'Balanced baseline water levels and steady unobstructed flow across the demonstration network.',
  },
  heavy_rainfall: {
    label: 'Heavy Rainfall',
    description: 'Elevates rainfall intensity and runoff load while monitoring drainage response and flood risk.',
  },
  possible_blockage: {
    label: 'Possible Blockage',
    description: 'Raises water level while reducing flow in selected sections to trigger suspected blockage alerts.',
  },
  critical_water_level: {
    label: 'Critical Water Level',
    description: 'Pushes target drain sections above critical threshold to test high-priority alerts and risk ranking.',
  },
  sensor_failure: {
    label: 'Sensor Failure',
    description: 'Simulates offline communication and stalled or invalid readings without falsely marking blockage.',
  },
  maintenance_completed: {
    label: 'Maintenance Completed',
    description: 'Simulates post-cleaning flow recovery and water level drop to verify maintenance effectiveness.',
  },
};

export type AppPage =
  | 'dashboard'
  | 'monitoring'
  | 'sensors'
  | 'map'
  | 'blockage'
  | 'flood_risk'
  | 'alerts'
  | 'maintenance'
  | 'analytics'
  | 'reports'
  | 'settings';
