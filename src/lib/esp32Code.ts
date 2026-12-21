export const ESP32_ARDUINO_SKETCH = `/*
 * DrainSentry - ESP32 Sensor Node (Educational Tabletop Prototype)
 * ----------------------------------------------------------------
 * Hardware (Low-Voltage Clean Water Tabletop Channel Only):
 *   - ESP32 DevKit V1 (3.3V logic)
 *   - HC-SR04 Ultrasonic Sensor (water-level distance above surface)
 *     IMPORTANT: Use a 1k / 2k Ohm voltage divider on ECHO pin -> GPIO 18
 *     so the 5V ECHO signal is safely reduced to ~3.3V for the ESP32!
 *   - YF-S201 / Hall-effect Water Flow Sensor (signal -> GPIO 27 via divider if 5V)
 *   - Analog Rain Sensor Module (AO -> GPIO 34, ADC1 input)
 *   - Status LEDs: Green (GPIO 25), Yellow (GPIO 26), Red (GPIO 32)
 *   - Active Buzzer: GPIO 33
 *
 * SAFETY NOTE:
 *   - Use clean tap water inside an indoor tabletop acrylic channel only.
 *   - House the ESP32 inside a waterproof polycarbonate enclosure.
 *   - Never enter real drains or expose prototype electronics to sewage.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// -------- Wi-Fi & Server Configuration (replace with your local values) --------
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL    = "http://192.168.1.100:3000/api/sensor-data";

const char* DRAIN_ID      = "DRAIN_001";
const char* DEVICE_ID     = "ESP32_001";

// -------- Pin Definitions --------
#define TRIG_PIN        5
#define ECHO_PIN        18   // MUST connect via 5V -> 3.3V voltage divider
#define FLOW_PIN        27
#define RAIN_PIN        34   // Analog input (0 - 4095)
#define LED_GREEN_PIN   25
#define LED_YELLOW_PIN  26
#define LED_RED_PIN     32
#define BUZZER_PIN      33

// -------- Calibration Constants (adjust to your tabletop channel) --------
const float CHANNEL_DEPTH_CM     = 30.0; // Distance from sensor to empty channel floor
const float FLOW_PULSES_PER_LIT  = 450.0; // Typical YF-S201 value (calibrate with measured beaker)
const unsigned long INTERVAL_MS  = 5000;

volatile unsigned long flowPulseCount = 0;
unsigned long lastSampleTime = 0;

void IRAM_ATTR flowPulseISR() {
  flowPulseCount++;
}

float readUltrasonicWaterLevelPct() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30 ms timeout
  if (duration == 0) {
    return -1.0; // Invalid / timeout reading
  }

  float distanceCm = (duration * 0.0343f) / 2.0f;
  float waterDepth = CHANNEL_DEPTH_CM - distanceCm;
  float pct = (waterDepth / CHANNEL_DEPTH_CM) * 100.0f;
  return constrain(pct, 0.0f, 100.0f);
}

float readWaterFlowLpm(unsigned long elapsedMs) {
  noInterrupts();
  unsigned long pulses = flowPulseCount;
  flowPulseCount = 0;
  interrupts();

  float seconds = elapsedMs / 1000.0f;
  if (seconds <= 0.0f) return 0.0f;
  float liters = pulses / FLOW_PULSES_PER_LIT;
  return (liters / seconds) * 60.0f;
}

float readRainfallPct() {
  // Typical rain module: 4095 = dry, lower values = wetter
  int raw = analogRead(RAIN_PIN);
  float pct = ((4095.0f - (float)raw) / 4095.0f) * 100.0f;
  return constrain(pct, 0.0f, 100.0f);
}

void updateLocalIndicators(float levelPct, float flowLpm) {
  digitalWrite(LED_GREEN_PIN, LOW);
  digitalWrite(LED_YELLOW_PIN, LOW);
  digitalWrite(LED_RED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  if (levelPct < 0) {
    // Sensor fault blink indication
    digitalWrite(LED_YELLOW_PIN, HIGH);
    return;
  }

  if (levelPct >= 80.0f) {
    digitalWrite(LED_RED_PIN, HIGH);
    digitalWrite(BUZZER_PIN, HIGH);
  } else if (levelPct >= 60.0f || (levelPct >= 50.0f && flowLpm < 5.0f)) {
    digitalWrite(LED_YELLOW_PIN, HIGH);
  } else {
    digitalWrite(LED_GREEN_PIN, HIGH);
  }
}

void sendReading(float waterLevel, float waterFlow, float rainfall) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi disconnected; attempting reconnect...");
    WiFi.reconnect();
    return;
  }

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> doc;
  doc["drain_id"] = DRAIN_ID;
  doc["device_id"] = DEVICE_ID;
  doc["water_level"] = waterLevel;
  doc["water_flow"] = waterFlow;
  doc["rainfall"] = rainfall;

  String payload;
  serializeJson(doc, payload);

  int httpCode = http.POST(payload);
  Serial.printf("POST %s -> HTTP %d | Payload: %s\\n", SERVER_URL, httpCode, payload.c_str());

  if (httpCode > 0) {
    Serial.println(http.getString());
  }
  http.end();
}

void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  pinMode(LED_GREEN_PIN, OUTPUT);
  pinMode(LED_YELLOW_PIN, OUTPUT);
  pinMode(LED_RED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowPulseISR, FALLING);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to Wi-Fi");
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 30) {
    delay(500);
    Serial.print(".");
    tries++;
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " Connected!" : " Offline (retrying in loop)");

  lastSampleTime = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastSampleTime >= INTERVAL_MS) {
    unsigned long elapsed = now - lastSampleTime;
    lastSampleTime = now;

    float waterLevel = readUltrasonicWaterLevelPct();
    float waterFlow  = readWaterFlowLpm(elapsed);
    float rainfall   = readRainfallPct();

    updateLocalIndicators(waterLevel, waterFlow);
    sendReading(waterLevel, waterFlow, rainfall);
  }
}
`;

export const PYTHON_FLASK_GUIDE = `DrainSentry/
├── app.py                     # Flask entry point & API bootstrap
├── config.py                  # SQLite URI & illustrative defaults
├── requirements.txt           # flask, flask-sqlalchemy, flask-cors
├── README.md                  # VS Code Windows 10 setup guide
├── models/
│   ├── __init__.py
│   ├── drain.py               # DrainSection SQLAlchemy model
│   ├── sensor.py              # SensorReading & SensorHealth models
│   ├── alert.py               # Alert model
│   └── maintenance.py         # MaintenanceTask & MaintenanceHistory models
├── routes/
│   ├── dashboard.py
│   ├── sensors.py             # GET /api/sensor-readings, POST /api/sensor-data
│   ├── alerts.py
│   ├── maintenance.py
│   └── reports.py             # CSV export via Python csv module
├── services/
│   ├── blockage_detector.py   # Rule-based suspected blockage engine
│   ├── flood_risk.py          # Illustrative risk scoring & explanations
│   ├── sensor_health.py       # Offline, invalid, and stalled sensor checks
│   └── alert_service.py
├── simulator/
│   └── sensor_simulator.py
├── hardware/
│   └── esp32_sensor_code.ino
├── database/
│   └── db.py
├── templates/                 # Bootstrap 5 + Chart.js + Leaflet views
├── static/
└── instance/
    └── drainsentry.db`;
