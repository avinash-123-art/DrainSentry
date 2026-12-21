import { useEffect, useRef } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';

Chart.register(
  LineController,
  BarController,
  ScatterController,
  LineElement,
  BarElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend
);

function getThemeColors(dark: boolean) {
  return {
    text: dark ? '#cbd5e1' : '#334155',
    muted: dark ? '#94a3b8' : '#64748b',
    grid: dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
    tooltipBg: dark ? '#0f172a' : '#ffffff',
    tooltipBorder: dark ? '#334155' : '#cbd5e1',
  };
}

interface DualLineChartProps {
  labels: string[];
  levelData: number[];
  flowData: number[];
  dark: boolean;
  height?: number;
}

export function WaterLevelVsFlowChart({
  labels,
  levelData,
  flowData,
  dark,
  height = 260,
}: DualLineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }
    const c = getThemeColors(dark);

    const config: ChartConfiguration<'line'> = {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Water Level (%)',
            data: levelData,
            borderColor: dark ? '#38bdf8' : '#0f4c81',
            backgroundColor: dark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(15, 76, 129, 0.1)',
            borderWidth: 2,
            tension: 0.32,
            fill: true,
            pointRadius: 2.5,
            pointHoverRadius: 5,
            yAxisID: 'yLevel',
          },
          {
            label: 'Water Flow (L/min)',
            data: flowData,
            borderColor: dark ? '#34d399' : '#0f766e',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [4, 3],
            tension: 0.32,
            pointRadius: 2.5,
            pointHoverRadius: 5,
            yAxisID: 'yFlow',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            labels: {
              color: c.text,
              boxWidth: 12,
              boxHeight: 2,
              usePointStyle: false,
              font: { family: 'Public Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: c.tooltipBg,
            titleColor: c.text,
            bodyColor: c.text,
            borderColor: c.tooltipBorder,
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            ticks: { color: c.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
            grid: { display: false },
          },
          yLevel: {
            type: 'linear',
            position: 'left',
            min: 0,
            max: 100,
            title: { display: true, text: 'Level (%)', color: c.muted, font: { size: 11 } },
            ticks: { color: c.muted },
            grid: { color: c.grid },
          },
          yFlow: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 28,
            title: { display: true, text: 'Flow (L/min)', color: c.muted, font: { size: 11 } },
            ticks: { color: c.muted },
            grid: { drawOnChartArea: false },
          },
        },
      },
    };

    chartRef.current = new Chart(canvas, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [labels, levelData, flowData, dark]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

interface RainfallBarChartProps {
  labels: string[];
  rainfallData: number[];
  dark: boolean;
  height?: number;
}

export function RainfallHistoryChart({
  labels,
  rainfallData,
  dark,
  height = 240,
}: RainfallBarChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();
    const c = getThemeColors(dark);

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Rainfall Intensity (%)',
            data: rainfallData,
            backgroundColor: dark ? 'rgba(96, 165, 250, 0.7)' : 'rgba(37, 99, 235, 0.7)',
            borderRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            labels: {
              color: c.text,
              boxWidth: 10,
              font: { family: 'Public Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: c.tooltipBg,
            titleColor: c.text,
            bodyColor: c.text,
            borderColor: c.tooltipBorder,
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            ticks: { color: c.muted, maxTicksLimit: 8 },
            grid: { display: false },
          },
          y: {
            min: 0,
            max: 100,
            ticks: { color: c.muted },
            grid: { color: c.grid },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [labels, rainfallData, dark]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

interface SingleSeriesLineChartProps {
  labels: string[];
  values: number[];
  label: string;
  color: string;
  yMax?: number;
  dark: boolean;
  height?: number;
}

export function SingleSeriesLineChart({
  labels,
  values,
  label,
  color,
  yMax,
  dark,
  height = 220,
}: SingleSeriesLineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();
    const c = getThemeColors(dark);

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label,
            data: values,
            borderColor: color,
            backgroundColor: `${color}1f`,
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            labels: {
              color: c.text,
              boxWidth: 12,
              boxHeight: 2,
              font: { family: 'Public Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: c.tooltipBg,
            titleColor: c.text,
            bodyColor: c.text,
            borderColor: c.tooltipBorder,
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            ticks: { color: c.muted, maxTicksLimit: 8 },
            grid: { display: false },
          },
          y: {
            min: 0,
            max: yMax,
            ticks: { color: c.muted },
            grid: { color: c.grid },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [labels, values, label, color, yMax, dark]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

interface ScatterProps {
  points: Array<{ x: number; y: number; label: string; condition: 'GREEN' | 'YELLOW' | 'RED' }>;
  dark: boolean;
  height?: number;
}

export function LevelFlowScatterChart({ points, dark, height = 240 }: ScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();
    const c = getThemeColors(dark);

    const colorFor = (cond: 'GREEN' | 'YELLOW' | 'RED') =>
      cond === 'RED' ? '#dc2626' : cond === 'YELLOW' ? '#d97706' : '#16a34a';

    chartRef.current = new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Drain Sections (Level vs Flow)',
            data: points.map((p) => ({ x: p.x, y: p.y })),
            pointBackgroundColor: points.map((p) => colorFor(p.condition)),
            pointBorderColor: dark ? '#0f172a' : '#ffffff',
            pointBorderWidth: 1.5,
            pointRadius: 7,
            pointHoverRadius: 9,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            labels: {
              color: c.text,
              font: { family: 'Public Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: c.tooltipBg,
            titleColor: c.text,
            bodyColor: c.text,
            borderColor: c.tooltipBorder,
            borderWidth: 1,
            callbacks: {
              label: (ctx) => {
                const pt = points[ctx.dataIndex];
                if (!pt) return '';
                return `${pt.label}: Level ${pt.x}%, Flow ${pt.y} L/min`;
              },
            },
          },
        },
        scales: {
          x: {
            min: 0,
            max: 100,
            title: { display: true, text: 'Water Level (%)', color: c.muted, font: { size: 11 } },
            ticks: { color: c.muted },
            grid: { color: c.grid },
          },
          y: {
            min: 0,
            max: 24,
            title: { display: true, text: 'Water Flow (L/min)', color: c.muted, font: { size: 11 } },
            ticks: { color: c.muted },
            grid: { color: c.grid },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [points, dark]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}
