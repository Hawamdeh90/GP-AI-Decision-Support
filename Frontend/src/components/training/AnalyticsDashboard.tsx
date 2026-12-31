// src/components/training/AnalyticsDashboard.tsx
// CSS-only redesigned Analytics Dashboard (NO Tailwind required)

import { useEffect, useMemo, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import { api, TrainingStats } from "../../api";

const PIE_COLORS = ["#22c55e", "#ef4444"];

// 🎨 Diagnosis-specific colours (Option A – recommended)
const DIAG_COLORS: Record<string, string> = {
  Pneumonia: "#ef4444",                 // red – high risk
  "Anxiety / Panic Attack": "#f59e0b",  // amber
  Influenza: "#22c55e",                 // green
  UTI: "#3b82f6",                       // blue
};

function clampPct(x: number) {
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, x));
}
function formatPct(x: number) {
  return `${clampPct(x).toFixed(1)}%`;
}
function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

type Tone = "good" | "warn" | "bad";
function gapTone(absGap: number): Tone {
  if (absGap < 5) return "good";
  if (absGap < 15) return "warn";
  return "bad";
}

export default function AnalyticsDashboard() {
  const [stats, setStats] = useState<TrainingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        const data = await api.getTrainingStats();
        if (cancelled) return;

        setStats({
          total_attempts: Number(data.total_attempts ?? 0),
          correct_attempts: Number(data.correct_attempts ?? 0),
          incorrect_attempts: Number(data.incorrect_attempts ?? 0),
          accuracy: Number(data.accuracy ?? 0),
          avg_confidence: Number(data.avg_confidence ?? 0),
          last_attempt_at: data.last_attempt_at ?? null,
          diagnosis_distribution: data.diagnosis_distribution ?? {},
        });
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || "Failed to load training analytics");
          setStats(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const total = stats?.total_attempts ?? 0;
  const correct = stats?.correct_attempts ?? 0;
  const incorrect = Math.max(
    Number(stats?.incorrect_attempts ?? total - correct),
    0
  );

  const accuracy = clampPct(stats?.accuracy ?? 0);
  const confidence = clampPct(stats?.avg_confidence ?? 0);
  const gap = confidence - accuracy;
  const absGap = Math.abs(gap);
  const tone: Tone = gapTone(absGap);

  const pieData = useMemo(
    () => [
      { name: "Matches", value: correct },
      { name: "Differences", value: incorrect },
    ],
    [correct, incorrect]
  );

  const barData = useMemo(() => {
    const dist = stats?.diagnosis_distribution ?? {};
    return Object.entries(dist)
      .map(([name, count]) => ({ name, count: Number(count) || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [stats?.diagnosis_distribution]);

  const mostCommon = barData[0]?.name ?? "—";

  if (loading) return <p style={{ color: "#64748b" }}>Loading analytics…</p>;
  if (error) return <div className="ad-alert">{error}</div>;
  if (!stats) return <p>No data available.</p>;

  return (
    <div className="ad-page">
      <div className="ad-wrap">
        {/* Header */}
        <div>
          <h2>Analytics & Performance Overview</h2>
          <p className="ad-subtitle">
            Training performance, self-reported confidence & diagnosis usage.
          </p>
          <div className="ad-meta">
            Last activity: {formatDate(stats.last_attempt_at)}
          </div>
        </div>

        {/* KPI Row */}
        <div className="ad-kpiGrid">
          <div className="ad-card">
            <div className="ad-label">🧪 Cases analysed</div>
            <div className="ad-kpi">{total}</div>
            <div className="ad-hint">
              Matches: {correct} • Differences: {incorrect}
            </div>
          </div>

          <div className="ad-card">
            <div className="ad-label">🎯 Agreement</div>
            <div className="ad-kpi">{formatPct(accuracy)}</div>
            <div className="ad-hint">Based on total attempts</div>
          </div>

          <div className="ad-card">
            <div className="ad-label">📊 Avg. confidence</div>
            <div className="ad-kpi">{formatPct(confidence)}</div>
            <div className="ad-hint">Self-reported decision confidence</div>
          </div>

          <div className={`ad-card ad-tone-${tone}`}>
            <div className="ad-label">⚠️ Descriptive gap</div>
            <div className="ad-kpi">{gap >= 0 ? "+" : ""}{gap.toFixed(1)}%</div>
            <div className="ad-hint">Gap = confidence − agreement (descriptive only)</div>
          </div>
        </div>

        {/* Charts */}
        <div className="ad-charts">
          <div className="ad-card">
            <h4>Agreement breakdown</h4>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} dataKey="value" innerRadius={70} outerRadius={105}>
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="ad-card">
            <h4>Diagnosis frequency</h4>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-18} textAnchor="end" height={70} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {barData.map((entry, index) => (
                    <Cell
                      key={index}
                      fill={DIAG_COLORS[entry.name] || "#94a3b8"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Insight */}
        <div className="ad-card">
          <h4>🧠 System Insight</h4>
          <p>
            Agreement is not a measure of diagnostic correctness. A difference warrants reflection, not automatic correction. The most frequently selected label is
            <strong> {mostCommon}</strong>, for this sample of fictional training attempts.
          </p>
          <div className="ad-reco">
            Reflection: compare the supporting evidence and competing explanations before drawing conclusions.
          </div>
        </div>
      </div>

      {/* CSS */}
      <style>{`
        .ad-page{ background:#eef2f7; }
        .ad-wrap{ max-width:1150px; margin:0 auto; display:flex; flex-direction:column; gap:18px; }
        h2{ margin:0; font-size:26px; }
        h4{ margin:0 0 8px 0; font-size:14px; }
        .ad-subtitle{ color:#475569; font-size:14px; }
        .ad-meta{ font-size:12px; color:#64748b; margin-top:6px; }

        .ad-kpiGrid{ display:grid; grid-template-columns:repeat(4,1fr); gap:14px; }
        .ad-charts{ display:grid; grid-template-columns:1.2fr 1fr; gap:14px; }

        .ad-card{
          background:#fff;
          border:1px solid #dbe3ef;
          border-radius:14px;
          padding:16px;
        }

        .ad-label{ font-size:13px; font-weight:700; color:#334155; }
        .ad-kpi{ font-size:34px; font-weight:800; margin-top:6px; }
        .ad-hint{ font-size:12px; color:#64748b; margin-top:6px; }

        .ad-tone-good{ border-color:#bbf7d0; }
        .ad-tone-warn{ border-color:#fde68a; }
        .ad-tone-bad{ border-color:#fecaca; }

        .ad-reco{
          margin-top:10px;
          padding:10px;
          border-radius:10px;
          background:#f8fafc;
          font-size:13px;
        }

        @media(max-width:1100px){
          .ad-kpiGrid{ grid-template-columns:repeat(2,1fr); }
          .ad-charts{ grid-template-columns:1fr; }
        }
        @media(max-width:640px){
          .ad-kpiGrid{ grid-template-columns:1fr; }
        }
      `}</style>
    </div>
  );
}
