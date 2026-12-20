// One-time Chart.js registration and shared dark-theme options.
import { BarElement, CategoryScale, Chart, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
Chart.register(BarElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip);
Chart.defaults.color = "#9CA3AF";
Chart.defaults.font.family = "Inter, system-ui, sans-serif";

export const chartOptions = (max = 100) => ({
  responsive: true, maintainAspectRatio: false,
  scales: { y: { min: 0, max, grid: { color: "rgba(156, 163, 175, 0.12)" } }, x: { grid: { display: false } } },
  plugins: { legend: { labels: { boxWidth: 12, usePointStyle: true } } },
});
export const COLORS = { blue: "#397BFF", green: "#B7F34A", emerald: "#35E3A0", amber: "#F59E0B" };
export const shortDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
