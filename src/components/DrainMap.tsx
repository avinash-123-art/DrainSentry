import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { DrainSection } from '../types/drainsentry';
import { conditionLabel } from './StatusText';

interface DrainMapProps {
  drains: DrainSection[];
  height?: number;
  selectedDrainId?: string | null;
  onSelectDrain?: (drainId: string) => void;
}

export function DrainMap({
  drains,
  height = 380,
  selectedDrainId,
  onSelectDrain,
}: DrainMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.972, 77.595],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Demonstration coordinates',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const drain of drains) {
      const color =
        drain.condition === 'RED'
          ? '#dc2626'
          : drain.condition === 'YELLOW'
          ? '#d97706'
          : '#16a34a';

      const isSelected = selectedDrainId === drain.id;

      const marker = L.circleMarker([drain.lat, drain.lng], {
        radius: isSelected ? 12 : drain.condition === 'RED' ? 10 : 8,
        fillColor: color,
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      // Build popup safely using DOM nodes (no unsafe raw HTML interpolation)
      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '200px';
      popupEl.style.fontSize = '12px';
      popupEl.style.lineHeight = '1.45';

      const title = document.createElement('div');
      title.style.fontWeight = '700';
      title.style.marginBottom = '2px';
      title.textContent = `${drain.id} · ${drain.name}`;
      popupEl.appendChild(title);

      const meta = document.createElement('div');
      meta.style.color = '#64748b';
      meta.style.marginBottom = '6px';
      meta.textContent = `${drain.zone} · Demo coordinates`;
      popupEl.appendChild(meta);

      const lines = [
        `Condition: ${conditionLabel(drain.condition)} (${drain.floodRiskLevel})`,
        `Water Level: ${drain.waterLevel.toFixed(1)}% · Flow: ${drain.waterFlow.toFixed(1)} L/min`,
        `Rainfall: ${drain.rainfall.toFixed(0)}% (${drain.rainfallStatus})`,
        drain.suspectedBlockage
          ? 'Flag: Suspected blockage — inspection required'
          : 'Blockage check: None flagged',
      ];
      for (const text of lines) {
        const line = document.createElement('div');
        line.textContent = text;
        popupEl.appendChild(line);
      }

      if (onSelectDrain) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Inspect Section';
        btn.style.marginTop = '8px';
        btn.style.padding = '4px 10px';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.borderRadius = '6px';
        btn.style.border = 'none';
        btn.style.backgroundColor = '#0f4c81';
        btn.style.color = '#ffffff';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => onSelectDrain(drain.id));
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);
    }
  }, [drains, selectedDrainId, onSelectDrain]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedDrainId) return;
    const drain = drains.find((d) => d.id === selectedDrainId);
    if (drain) {
      map.panTo([drain.lat, drain.lng], { animate: true });
    }
  }, [selectedDrainId, drains]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-slate-900"
    />
  );
}
