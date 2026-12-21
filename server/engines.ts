import type {
  DrainCondition,
  FloodRiskLevel,
  RainfallStatus,
  SensorHealthRecord,
  SensorHealthStatus,
  SensorReading,
  SystemSettings,
} from '../src/types/drainsentry';

export function getRainfallStatus(rainfallPct: number): RainfallStatus {
  if (rainfallPct >= 65) return 'Heavy';
  if (rainfallPct >= 35) return 'Moderate';
  if (rainfallPct >= 12) return 'Light';
  return 'Dry';
}

export interface BlockageEvaluation {
  suspectedBlockage: boolean;
  confidence: 'None' | 'Possible' | 'Likely';
  reasons: string[];
  summary: string;
  condition: DrainCondition;
  suggestedAction: string;
}

export interface FloodRiskEvaluation {
  level: FloodRiskLevel;
  score: number;
  explanation: string;
}

/**
 * Rule-based blockage detection engine.
 * IMPORTANT: A sensor alone cannot confirm physical debris. Findings are
 * strictly labeled as "suspected blockage requiring inspection".
 */
export function evaluateBlockage(
  waterLevel: number,
  waterFlow: number,
  rainfall: number,
  recentReadings: SensorReading[],
  sensorStatus: SensorHealthStatus,
  settings: SystemSettings
): BlockageEvaluation {
  // Never interpret a disconnected or invalid sensor as proof of blockage
  if (sensorStatus === 'Offline') {
    return {
      suspectedBlockage: false,
      confidence: 'None',
      reasons: [],
      summary: 'Sensor offline — drainage condition cannot be assessed reliably until telemetry resumes.',
      condition: 'YELLOW',
      suggestedAction: 'Inspect power supply, Wi-Fi connectivity, and wiring before assuming a blockage.',
    };
  }

  const reasons: string[] = [];
  const validRecent = recentReadings.filter((r) => r.isValid);
  const prev = validRecent.length >= 2 ? validRecent[validRecent.length - 2] : validRecent[0];
  const levelDelta = prev ? waterLevel - prev.waterLevel : 0;
  const flowDelta = prev ? waterFlow - prev.waterFlow : 0;

  const risingUnusually = levelDelta >= settings.risingLevelDeltaPct;
  const flowDecreasing = flowDelta <= -settings.flowDropDeltaLpm;
  const lowFlow = waterFlow <= settings.lowFlowThresholdLpm;
  const heavyRain = rainfall >= settings.heavyRainfallPct;
  const highLevel = waterLevel >= settings.warningWaterLevelPct;
  const criticalLevel = waterLevel >= settings.criticalWaterLevelPct;

  const tailWindow = validRecent.slice(-settings.sustainedHighLevelCount);
  const sustainedHigh =
    tailWindow.length >= settings.sustainedHighLevelCount &&
    tailWindow.every((r) => r.waterLevel >= settings.warningWaterLevelPct);

  const suddenChange = Math.abs(levelDelta) >= settings.suddenChangeDeltaPct;

  if (risingUnusually && (flowDecreasing || lowFlow)) {
    reasons.push(
      `Water level rose by ${levelDelta.toFixed(1)}% while flow ${
        flowDecreasing ? `dropped by ${Math.abs(flowDelta).toFixed(1)} L/min` : `remains low (${waterFlow.toFixed(1)} L/min)`
      }.`
    );
  } else if (risingUnusually) {
    reasons.push(`Water level increased unusually quickly (+${levelDelta.toFixed(1)}% since prior reading).`);
  }

  if (flowDecreasing && waterLevel >= 40) {
    reasons.push(`Water flow declined by ${Math.abs(flowDelta).toFixed(1)} L/min while water depth stayed elevated.`);
  }

  if (sustainedHigh) {
    reasons.push(
      `Water level stayed above the illustrative warning threshold (${settings.warningWaterLevelPct}%) across ${tailWindow.length} consecutive readings.`
    );
  }

  if (heavyRain && lowFlow) {
    reasons.push(
      `Heavy rainfall (${rainfall.toFixed(0)}%) observed alongside poor outflow (${waterFlow.toFixed(1)} L/min), indicating possible restriction.`
    );
  }

  if (suddenChange && !reasons.some((r) => r.includes('increased unusually'))) {
    reasons.push(
      `Sudden sensor reading shift of ${levelDelta > 0 ? '+' : ''}${levelDelta.toFixed(1)}% detected — check for surge or debris.`
    );
  }

  const suspectedBlockage =
    (risingUnusually && (flowDecreasing || lowFlow)) ||
    (heavyRain && lowFlow) ||
    (highLevel && lowFlow) ||
    (sustainedHigh && waterFlow < settings.lowFlowThresholdLpm * 1.4);

  let confidence: 'None' | 'Possible' | 'Likely' = 'None';
  if (suspectedBlockage && (criticalLevel || reasons.length >= 2)) {
    confidence = 'Likely';
  } else if (suspectedBlockage) {
    confidence = 'Possible';
  }

  let condition: DrainCondition = 'GREEN';
  if (criticalLevel || (suspectedBlockage && waterLevel >= settings.warningWaterLevelPct + 5)) {
    condition = 'RED';
  } else if (highLevel || suspectedBlockage || reasons.length > 0 || sensorStatus === 'Warning') {
    condition = 'YELLOW';
  }

  let summary = 'Normal drainage behavior with unobstructed flow relative to rainfall.';
  let suggestedAction = 'Continue routine scheduled monitoring.';

  if (criticalLevel && suspectedBlockage) {
    summary = 'Suspected blockage requiring urgent inspection — critical water level paired with restricted flow.';
    suggestedAction = 'Dispatch inspection team to check grate inlet and downstream channel safely after water recedes.';
  } else if (criticalLevel) {
    summary = `Water level (${waterLevel.toFixed(0)}%) exceeded the illustrative critical threshold (${settings.criticalWaterLevelPct}%).`;
    suggestedAction = 'Prioritize on-site visual inspection and monitor adjacent downstream sections.';
  } else if (suspectedBlockage) {
    summary = `Suspected blockage requiring inspection — ${reasons[0]}`;
    suggestedAction = 'Schedule visual inlet inspection to verify whether debris or silt is restricting flow.';
  } else if (highLevel) {
    summary = `Elevated water level (${waterLevel.toFixed(0)}%) above warning threshold (${settings.warningWaterLevelPct}%).`;
    suggestedAction = 'Monitor next readings closely for declining outflow or rising trend.';
  } else if (reasons.length > 0) {
    summary = `Unusual change noted: ${reasons[0]}`;
    suggestedAction = 'Review recent sensor history and verify sensor stability.';
  }

  return {
    suspectedBlockage,
    confidence,
    reasons,
    summary,
    condition,
    suggestedAction,
  };
}

/**
 * Illustrative flood-risk assessment engine.
 * Combines water level, trend, flow, rainfall, and suspected blockage status.
 * Does NOT claim to predict actual flooding with certainty.
 */
export function evaluateFloodRisk(
  waterLevel: number,
  previousWaterLevel: number,
  waterFlow: number,
  rainfall: number,
  suspectedBlockage: boolean,
  sensorStatus: SensorHealthStatus,
  settings: SystemSettings
): FloodRiskEvaluation {
  if (sensorStatus === 'Offline') {
    return {
      level: 'Moderate Risk',
      score: 45,
      explanation:
        'Estimated conservatively as Moderate because sensor telemetry is offline. Physical or sensor check is recommended.',
    };
  }

  let score = 0;
  const factors: string[] = [];

  // Water level contribution (0-40)
  if (waterLevel >= settings.criticalWaterLevelPct) {
    score += 40;
    factors.push(`water level is critically high (${waterLevel.toFixed(0)}%)`);
  } else if (waterLevel >= settings.warningWaterLevelPct) {
    score += 26;
    factors.push(`water level is elevated (${waterLevel.toFixed(0)}%)`);
  } else if (waterLevel >= 40) {
    score += 12;
  } else {
    score += 4;
  }

  // Rising trend contribution (0-18)
  const delta = waterLevel - previousWaterLevel;
  if (delta >= settings.risingLevelDeltaPct) {
    score += 18;
    factors.push(`water level is rising (+${delta.toFixed(1)}%)`);
  } else if (delta > 3) {
    score += 8;
    factors.push('water level is edging upward');
  }

  // Flow contribution (0-16)
  if (waterFlow <= settings.lowFlowThresholdLpm) {
    score += 16;
    factors.push(`flow is low (${waterFlow.toFixed(1)} L/min)`);
  } else if (waterFlow <= settings.lowFlowThresholdLpm * 1.6 && waterLevel >= 50) {
    score += 8;
    factors.push('flow is sluggish for current depth');
  }

  // Rainfall contribution (0-16)
  if (rainfall >= settings.heavyRainfallPct) {
    score += 16;
    factors.push(`rainfall is heavy (${rainfall.toFixed(0)}%)`);
  } else if (rainfall >= 35) {
    score += 8;
    factors.push(`rainfall is moderate (${rainfall.toFixed(0)}%)`);
  }

  // Suspected blockage multiplier (+15)
  if (suspectedBlockage) {
    score += 15;
    factors.push('a suspected blockage is active');
  }

  const boundedScore = Math.max(0, Math.min(100, Math.round(score)));

  let level: FloodRiskLevel = 'Low Risk';
  if (boundedScore >= 75) level = 'Critical Risk';
  else if (boundedScore >= 52) level = 'High Risk';
  else if (boundedScore >= 28) level = 'Moderate Risk';

  const explanation =
    factors.length > 0
      ? `${level} estimated because ${factors.join(', ')}. Real-world deployment requires local calibration.`
      : `${level} estimated because water level (${waterLevel.toFixed(0)}%), flow (${waterFlow.toFixed(
          1
        )} L/min), and rainfall (${rainfall.toFixed(0)}%) remain within normal illustrative ranges.`;

  return { level, score: boundedScore, explanation };
}

export function evaluateSensorHealth(
  drainId: string,
  drainName: string,
  deviceId: string,
  readings: SensorReading[],
  lastReadingAt: string,
  settings: SystemSettings,
  forcedOffline = false
): SensorHealthRecord {
  const now = Date.now();
  const lastMs = Date.parse(lastReadingAt);
  const minutesSinceLastReading = Number.isFinite(lastMs)
    ? Math.max(0, Math.round((now - lastMs) / 60000))
    : 999;

  const recent = readings.slice(-8);
  const invalidReadingsCount = recent.filter((r) => !r.isValid).length;

  let constantReadingsCount = 0;
  if (recent.length >= 2) {
    const latest = recent[recent.length - 1];
    for (let i = recent.length - 1; i >= 0; i--) {
      if (
        recent[i].isValid &&
        Math.abs(recent[i].waterLevel - latest.waterLevel) < 0.05 &&
        Math.abs(recent[i].waterFlow - latest.waterFlow) < 0.05
      ) {
        constantReadingsCount++;
      } else {
        break;
      }
    }
  }

  const issues: string[] = [];
  let status: SensorHealthStatus = 'Online';
  let recommendedCheck = 'No sensor action needed.';

  if (forcedOffline || minutesSinceLastReading >= settings.offlineTimeoutMinutes) {
    status = 'Offline';
    issues.push(
      forcedOffline
        ? 'Communication lost with sensor node (simulated failure).'
        : `No valid reading received for ${minutesSinceLastReading} minute(s).`
    );
    recommendedCheck = 'Check ESP32 power, waterproof connector seals, and Wi-Fi signal.';
  } else {
    if (invalidReadingsCount > 0) {
      status = 'Warning';
      issues.push(`${invalidReadingsCount} invalid or out-of-range reading(s) detected recently.`);
      recommendedCheck = 'Inspect ultrasonic sensor clearance and echo pin voltage divider.';
    }
    if (constantReadingsCount >= settings.constantReadingLimit) {
      status = 'Warning';
      issues.push(
        `Readings remained unusually constant across ${constantReadingsCount} consecutive samples.`
      );
      recommendedCheck = 'Verify float/ultrasonic surface reflection and flow turbine rotation.';
    }
  }

  const missingReadingsCount = forcedOffline ? 3 : minutesSinceLastReading > 10 ? Math.floor(minutesSinceLastReading / 5) : 0;

  return {
    drainId,
    drainName,
    deviceId,
    status,
    lastReadingAt,
    minutesSinceLastReading,
    missingReadingsCount,
    invalidReadingsCount,
    constantReadingsCount,
    issues,
    recommendedCheck,
  };
}
