"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type DailyPoint = { label: string; total: number };
type PiePoint = { name: string; value: number; color: string };

export default function DashboardCharts({
  dailyData,
  pieData,
  range,
  cycle,
  loading,
  onChangeRange,
}: {
  dailyData: DailyPoint[];
  pieData: PiePoint[];
  range: 7 | 30;
  cycle: string | null;
  loading: boolean;
  onChangeRange: (range: 7 | 30) => void;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">
            Periode Pengujian ({range} hari terakhir){cycle ? ` — ${cycle}` : ""}
          </h2>
          <div className="flex gap-2 text-xs" role="group" aria-label="Rentang periode pengujian">
            <button
              onClick={() => onChangeRange(7)}
              disabled={loading}
              aria-pressed={range === 7}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 ${range === 7 ? "border-primary bg-primary text-surface shadow" : "border-input-border bg-surface text-muted hover:border-primary"}`}
            >
              7 hari
            </button>
            <button
              onClick={() => onChangeRange(30)}
              disabled={loading}
              aria-pressed={range === 30}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 ${range === 30 ? "border-primary bg-primary text-surface shadow" : "border-input-border bg-surface text-muted hover:border-primary"}`}
            >
              30 hari
            </button>
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData}>
              <XAxis dataKey="label" fontSize={10} interval={2} stroke="#5e6d62" />
              <YAxis allowDecimals={false} stroke="#5e6d62" />
              <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#4f6b4f", background: "#ffffff", color: "#22302a" }} />
              <Bar dataKey="total" fill="#658864" radius={[4, 4, 0, 0]} isAnimationActive={!reduceMotion} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-ink">Hasil Pengujian Bulan Ini</h2>
        {pieData.every((d) => d.value === 0) ? (
          // Recharts tidak menggambar apa pun untuk nilai nol; tanpa ini kartunya tampak rusak.
          <div className="flex h-64 items-center justify-center">
            <div className="flex h-[180px] w-[180px] items-center justify-center rounded-full border-[35px] border-soft">
              <p className="text-center text-xs text-muted">Belum ada pengujian bulan ini</p>
            </div>
          </div>
        ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={90}
                isAnimationActive={!reduceMotion}
              >
                {pieData.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink">
          {pieData.map((d) => (
            <span key={d.name}>
              <span
                className="mr-1 inline-block h-2 w-2 rounded-full border border-primary/30"
                style={{ background: d.color }}
                aria-hidden
              />
              {d.name}: {d.value}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
