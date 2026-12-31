import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, OverviewV2Response, RangeKey } from "../api";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  Cell,
  LabelList,
} from "recharts";

const DIAGNOSIS_COLORS = [
  "#4CAF50",
  "#2196F3",
  "#FFC107",
  "#9C27B0",
  "#FF5722",
  "#00BCD4",
  "#8BC34A",
  "#E91E63",
];

const TRAINING_COLORS: Record<string, string> = {
  Matches: "#22c55e",
  Differences: "#ef4444",
};

export default function OverviewPage() {
  const navigate = useNavigate();

  const [range, setRange] = useState<RangeKey>("all");
  const [data, setData] = useState<OverviewV2Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  async function load(isRefresh = false) {
    setError(null);
    isRefresh ? setRefreshing(true) : setLoading(true);

    try {
      const res = (await api.getOverviewV2(range)) as OverviewV2Response;
      setData(res);
      setLastUpdated(new Date().toLocaleString());
    } catch (e: any) {
      setError(e?.message || "Failed to load overview data.");
    } finally {
      isRefresh ? setRefreshing(false) : setLoading(false);
    }
  }

  useEffect(() => {
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const totals = data?.totals;

  const patientTrendData = useMemo(() => {
    return (data?.patient_growth || []).map((x) => ({
      date: x.date,
      count: x.cumulative_count,
    }));
  }, [data]);

  const trainingBreakdownData = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Matches", value: data.training_performance.correct },
      { name: "Differences", value: data.training_performance.incorrect },
    ];
  }, [data]);

  const diagnosisFrequency = data?.diagnosis_frequency || [];
  const topDiagnosis = diagnosisFrequency.length ? diagnosisFrequency[0] : null;

  const riskData = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Low", value: data.risk_summary.low },
      { name: "Medium", value: data.risk_summary.medium },
      { name: "High", value: data.risk_summary.high },
    ];
  }, [data]);

  const canPlotPatientTrend = patientTrendData.length >= 2;

  const handleExport = (type: "csv" | "json") => {
    const url = type === "csv" ? api.exportOverviewCsvUrl() : api.exportOverviewJsonUrl();
    window.open(url, "_blank");
  };

  return (
    <div style={{ padding: 24 }}>
      {/* Header row */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
            Overview
          </h1>
          <p style={{ fontSize: 13, color: "#6b7280" }}>
            High-level view of your GP AI decision-support system.
            {lastUpdated ? ` • Last updated: ${lastUpdated}` : ""}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Date range */}
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeKey)}
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              padding: "8px 10px",
              background: "white",
              fontSize: 13,
            }}
            title="Date range"
          >
            <option value="all">All time</option>
            <option value="30d">Last 30 days</option>
            <option value="7d">Last 7 days</option>
          </select>

          {/* Refresh */}
          <button
            onClick={() => load(true)}
            disabled={refreshing || loading}
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              padding: "8px 12px",
              background: "white",
              cursor: "pointer",
              fontSize: 13,
            }}
            title="Refresh"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>

          {/* Export */}
          <button
            onClick={() => handleExport("csv")}
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              padding: "8px 12px",
              background: "white",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Export CSV
          </button>
          <button
            onClick={() => handleExport("json")}
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              padding: "8px 12px",
              background: "white",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Export JSON
          </button>
        </div>
      </div>

      {loading && <p style={{ fontSize: 13, color: "#6b7280" }}>Loading overview…</p>}
      {!loading && error && <p style={{ fontSize: 13, color: "#b91c1c" }}>{error}</p>}

      {/* KPI cards */}
      {!!totals && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 18 }}>
          <KpiCard
            label="Total patients"
            value={totals.total_patients.toString()}
            icon="🧑‍⚕️"
            onClick={() => navigate("/patients")}
          />
          <KpiCard
            label="Total diagnoses"
            value={totals.total_diagnoses.toString()}
            icon="🦠"
            onClick={() => navigate("/map")}
          />
          <KpiCard
            label="Training attempts"
            value={totals.training_attempts.toString()}
            icon="🎓"
            onClick={() => navigate("/analytics")}
          />
          <KpiCard
            label="Agreement with AI"
            value={`${totals.accuracy.toFixed(1)}%`}
            icon="📊"
            onClick={() => navigate("/analytics")}
          />
          <KpiCard
            label="Avg. student confidence"
            value={`${totals.avg_student_confidence.toFixed(1)}%`}
            icon="🔥"
            onClick={() => navigate("/analytics")}
          />
        </div>
      )}

      {/* Charts grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)",
          gap: 20,
          marginBottom: 20,
        }}
      >
        {/* Patient growth */}
        <Card
          title="Patient growth"
          subtitle={`Cumulative patients over time (${data?.range_label || "All time"}).`}
        >
          {!canPlotPatientTrend ? (
            <EmptyState text="Not enough date-stamped data to plot a trend yet. Add at least two patients to see growth." />
          ) : (
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <LineChart data={patientTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Training performance */}
        <Card title="Training performance" subtitle="Matching vs differing attempts (labelled + coloured).">
          {data?.training_performance.total === 0 ? (
            <EmptyState text="No training attempts recorded yet." />
          ) : (
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={trainingBreakdownData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="value" name="Attempts">
                    <LabelList dataKey="value" position="top" />
                    {trainingBreakdownData.map((entry, idx) => (
                      <Cell key={idx} fill={TRAINING_COLORS[entry.name] || "#111827"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Lower grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)",
          gap: 20,
          marginBottom: 20,
        }}
      >
        {/* Diagnosis frequency */}
        <Card title="Diagnosis frequency" subtitle="Top diagnoses aggregated from recorded diagnoses.">
          {!diagnosisFrequency.length ? (
            <EmptyState text="No diagnosis records yet. Add patients and record diagnoses via Training Mode." />
          ) : (
            <>
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={diagnosisFrequency}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="diagnosis" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" name="Cases">
                      <LabelList dataKey="count" position="top" />
                      {diagnosisFrequency.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={DIAGNOSIS_COLORS[index % DIAGNOSIS_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {topDiagnosis && (
                <p style={{ marginTop: 8, fontSize: 12, color: "#0f172a" }}>
                  <strong>Trending diagnosis:</strong> {topDiagnosis.diagnosis} (
                  {topDiagnosis.count} case{topDiagnosis.count !== 1 ? "s" : ""})
                </p>
              )}
            </>
          )}
        </Card>

        {/* Illustrative category bands */}
        <Card title="Illustrative category bands" subtitle="Fixed teaching categories of fictional labels; not patient-level risk.">
          {!data ||
          data.risk_summary.high + data.risk_summary.medium + data.risk_summary.low === 0 ? (
            <EmptyState text="No sufficient diagnosis distribution to compute risk bands yet." />
          ) : (
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={riskData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="value" name="Cases">
                    <LabelList dataKey="value" position="top" />
                    {riskData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.name === "High"
                            ? "#ef4444"
                            : entry.name === "Medium"
                            ? "#f59e0b"
                            : "#22c55e"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Bottom row */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 0.8fr)", gap: 20 }}>
        {/* Recent activity */}
        <Card title="Recent activity" subtitle="Latest patients and training attempts (audit-style summary).">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Latest patients</h3>
              <MiniTable
                columns={["Name", "Postcode", "Created"]}
                rows={(data?.recent_activity.patients || []).map((p) => [
                  p.full_name,
                  p.postcode || "—",
                  p.created_at ? new Date(p.created_at).toLocaleDateString() : "—",
                ])}
                empty="No patients yet."
              />
            </div>

            <div>
              <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Latest training attempts</h3>
              <MiniTable
                columns={["Result", "Student → AI", "Time"]}
                rows={(data?.recent_activity.attempts || []).map((a) => [
                  a.correct ? "Matches AI" : "Differs from AI",
                  `${a.student_diagnosis || "—"} → ${a.ai_diagnosis || "—"}`,
                  a.timestamp ? new Date(a.timestamp).toLocaleString() : "—",
                ])}
                empty="No attempts yet."
              />
            </div>
          </div>
        </Card>

        <div style={{ display: "grid", gap: 20 }}>
          {/* Data quality */}
          <Card title="Data quality" subtitle="Coverage indicators to support evaluation & limitations.">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
              <li><strong>With postcode:</strong> {data?.data_quality.pct_with_postcode.toFixed(1)}%</li>
              <li><strong>Geocodable:</strong> {data?.data_quality.pct_geocodable.toFixed(1)}%</li>
              <li><strong>With timestamp:</strong> {data?.data_quality.pct_with_timestamp.toFixed(1)}%</li>
            </ul>
            <p style={{ marginTop: 8, fontSize: 12, color: "#6b7280" }}>
              Useful for reporting limitations and data completeness in your dissertation.
            </p>
          </Card>

          {/* Model info */}
          <Card title="Model information" subtitle="Transparent model metadata for dissertation reporting.">
            <p style={{ fontSize: 13, margin: 0 }}>
              <strong>Name:</strong> {data?.model_info.model_name || "—"}
            </p>
            <p style={{ fontSize: 13, margin: "6px 0 0" }}>
              <strong>Version:</strong> {data?.model_info.version || "—"}
            </p>
            <p style={{ fontSize: 13, margin: "6px 0 0" }}>
              <strong>Last updated:</strong> {data?.model_info.last_updated || "—"}
            </p>
            <p style={{ fontSize: 12, color: "#6b7280", marginTop: 8 }}>
              {data?.model_info.notes || ""}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------------- UI Helpers ---------------------- */

function Card(props: { title: string; subtitle?: string; children: any }) {
  return (
    <div
      style={{
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        border: "1px solid #e5e7eb",
        boxShadow: "0 4px 10px rgba(15,23,42,0.04)",
      }}
    >
      <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4, color: "#0f172a" }}>
        {props.title}
      </h2>
      {props.subtitle && (
        <p style={{ fontSize: 12, color: "#6b7280", marginBottom: 10 }}>
          {props.subtitle}
        </p>
      )}
      {props.children}
    </div>
  );
}

function EmptyState(props: { text: string }) {
  return (
    <div
      style={{
        height: 180,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        color: "#9ca3af",
        textAlign: "center",
        padding: 8,
      }}
    >
      {props.text}
    </div>
  );
}

function KpiCard(props: { label: string; value: string; icon?: string; onClick?: () => void }) {
  const clickable = !!props.onClick;
  return (
    <div
      onClick={props.onClick}
      style={{
        flex: "1 1 180px",
        minWidth: 180,
        backgroundColor: "white",
        borderRadius: 12,
        padding: 12,
        border: "1px solid #e5e7eb",
        boxShadow: "0 4px 10px rgba(15,23,42,0.04)",
        cursor: clickable ? "pointer" : "default",
      }}
      title={clickable ? "Click to drill down" : undefined}
    >
      <div style={{ display: "flex", alignItems: "center", marginBottom: 4, gap: 6 }}>
        {props.icon && <span style={{ fontSize: 16 }}>{props.icon}</span>}
        <span style={{ fontSize: 11, color: "#6b7280" }}>{props.label}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#0f172a" }}>
        {props.value}
      </div>
      {clickable && (
        <div style={{ fontSize: 11, color: "#6b7280", marginTop: 4 }}>
          View details →
        </div>
      )}
    </div>
  );
}

function MiniTable(props: { columns: string[]; rows: string[][]; empty: string }) {
  if (!props.rows.length) {
    return <div style={{ fontSize: 12, color: "#9ca3af" }}>{props.empty}</div>;
  }

  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${props.columns.length}, 1fr)`,
          background: "#f8fafc",
          padding: "8px 10px",
          gap: 8,
        }}
      >
        {props.columns.map((c) => (
          <div key={c} style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>
            {c}
          </div>
        ))}
      </div>

      {props.rows.map((r, idx) => (
        <div
          key={idx}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${props.columns.length}, 1fr)`,
            padding: "8px 10px",
            gap: 8,
            borderTop: "1px solid #f1f5f9",
          }}
        >
          {r.map((cell, i) => (
            <div
              key={i}
              style={{
                fontSize: 12,
                color: "#0f172a",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {cell}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
