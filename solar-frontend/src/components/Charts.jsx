import { useEffect, useRef } from "react";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);
Chart.defaults.color = "#8b8bb0";
Chart.defaults.font.family = "Poppins, sans-serif";

const dashed = { color: "rgba(255,255,255,.08)", borderDash: [5, 5], drawTicks: false };

function useChart(build, deps) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = build(ref.current);
    return () => chart.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

function barGradient(context) {
  const { chart } = context;
  const area = chart.chartArea;
  if (!area) return "#d9922b";
  const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
  g.addColorStop(0, "#d9922b");
  g.addColorStop(1, "#17b890");
  return g;
}

/** Gradient bar chart (amber to green) */
export function BarChart({ labels, values }) {
  const ref = useChart(
    (canvas) =>
      new Chart(canvas, {
        type: "bar",
        data: {
          labels,
          datasets: [{ data: values, backgroundColor: barGradient, borderRadius: 8, borderSkipped: false, barPercentage: 0.62 }],
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, border: { display: false } },
            y: { grid: dashed, border: { display: false }, ticks: { display: false }, beginAtZero: true },
          },
        },
      }),
    [JSON.stringify(labels), JSON.stringify(values)]
  );
  return <canvas ref={ref} />;
}

/** Small line chart with dots */
export function Sparkline({ labels, values }) {
  const ref = useChart(
    (canvas) => {
      const last = values.length - 1;
      return new Chart(canvas, {
        type: "line",
        data: {
          labels,
          datasets: [{
            data: values,
            borderColor: "#1fb58f",
            backgroundColor: "rgba(31,181,143,.12)",
            fill: true,
            tension: 0.35,
            borderWidth: 1.5,
            pointRadius: values.map((_, i) => (i === 0 || i === last ? 3.5 : 2.5)),
            pointBackgroundColor: values.map((_, i) => (i === 0 ? "#ff5c7a" : i === last ? "#4d7cff" : "#5da0ff")),
          }],
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { x: { display: false }, y: { display: false } },
        },
      });
    },
    [JSON.stringify(labels), JSON.stringify(values)]
  );
  return <canvas ref={ref} />;
}

/** Two area lines (red + amber) */
export function AreaChart({ labels, a, b, nameA, nameB }) {
  const ref = useChart(
    (canvas) => {
      const ctx = canvas.getContext("2d");
      const red = ctx.createLinearGradient(0, 0, 0, 300);
      red.addColorStop(0, "rgba(255,92,74,.45)");
      red.addColorStop(1, "rgba(255,92,74,0)");
      const amber = ctx.createLinearGradient(0, 0, 0, 300);
      amber.addColorStop(0, "rgba(245,165,36,.35)");
      amber.addColorStop(1, "rgba(245,165,36,0)");
      return new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [
            { label: nameA, data: a, borderColor: "#ff6b4a", backgroundColor: red, fill: true, tension: 0.45, pointRadius: 0, borderWidth: 2 },
            { label: nameB, data: b, borderColor: "#f5a524", backgroundColor: amber, fill: true, tension: 0.45, pointRadius: 0, borderWidth: 2 },
          ],
        },
        options: {
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: { legend: { align: "end", labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8 } } },
          scales: {
            x: { grid: { display: false }, border: { display: false } },
            y: { grid: { color: "rgba(255,255,255,.08)" }, border: { display: false }, beginAtZero: true },
          },
        },
      });
    },
    [JSON.stringify(labels), JSON.stringify(a), JSON.stringify(b)]
  );
  return <canvas ref={ref} />;
}