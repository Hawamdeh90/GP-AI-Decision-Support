// src/pages/ModelsPage.tsx
import { useEffect, useMemo, useState } from "react";
import {
  api,
  ModelsSummaryResponse,
  ModelsMetricsResponse,
  ModelSummary,
  ModelOverallMetrics,
  DiagnosisMetricsBlock,
} from "../api";

type MetricKey = "accuracy" | "precision" | "recall" | "f1";

function formatPct0(v?: number) {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}
function formatPct1(v?: number) {
  if (v == null) return "—";
  return `${(v * 100).toFixed(1)}%`;
}

function tone(k: MetricKey) {
  // match the screenshot vibe: blue UI + green recall emphasis + purple f1
  const map: Record<
    MetricKey,
    { label: string; cls: string; dot: string; soft: string }
  > = {
    accuracy: {
      label: "Accuracy",
      cls: "mx-metric-acc",
      dot: "mx-dot-acc",
      soft: "mx-soft-acc",
    },
    precision: {
      label: "Precision",
      cls: "mx-metric-pre",
      dot: "mx-dot-pre",
      soft: "mx-soft-pre",
    },
    recall: {
      label: "Recall",
      cls: "mx-metric-rec",
      dot: "mx-dot-rec",
      soft: "mx-soft-rec",
    },
    f1: {
      label: "F1-score",
      cls: "mx-metric-f1",
      dot: "mx-dot-f1",
      soft: "mx-soft-f1",
    },
  };
  return map[k];
}

function getTeachingStars(modelId: string) {
  const map: Record<string, number> = {
    rule_based: 5,
    ml_logreg: 4,
    ml_rf: 3,
  };
  return map[modelId] ?? 3;
}

function Stars({ value }: { value: number }) {
  const full = Math.max(0, Math.min(5, value));
  const empty = 5 - full;
  return (
    <span className="mx-stars" aria-label={`${full}/5`}>
      {Array.from({ length: full }).map((_, i) => (
        <span key={`f-${i}`} className="mx-star mx-star-on">
          ★
        </span>
      ))}
      {Array.from({ length: empty }).map((_, i) => (
        <span key={`e-${i}`} className="mx-star mx-star-off">
          ★
        </span>
      ))}
    </span>
  );
}

function SmallRadar({
  a,
  p,
  r,
  f,
}: {
  a: number;
  p: number;
  r: number;
  f: number;
}) {
  const safe = (n: number) => Math.max(0, Math.min(1, n));
  const toPoints = (vals: number[]) => {
    const [aa, pp, rr, ff] = vals.map(safe);
    const cx = 98;
    const cy = 92;
    const max = 62;
    const top = `${cx},${cy - max * aa}`;
    const right = `${cx + max * pp},${cy}`;
    const bottom = `${cx},${cy + max * rr}`;
    const left = `${cx - max * ff},${cy}`;
    return `${top} ${right} ${bottom} ${left}`;
  };

  const pts = toPoints([a, p, r, f]);

  return (
    <svg width="196" height="184" className="mx-radar">
      {/* rings */}
      <polygon points="98,18 160,92 98,166 36,92" className="mx-radar-ring" />
      <polygon points="98,34 146,92 98,150 50,92" className="mx-radar-ring" />
      <polygon points="98,50 132,92 98,134 64,92" className="mx-radar-ring" />

      {/* labels */}
      <text x="98" y="12" textAnchor="middle" className="mx-radar-label">
        Accuracy
      </text>
      <text x="188" y="96" textAnchor="end" className="mx-radar-label">
        Precision
      </text>
      <text x="98" y="180" textAnchor="middle" className="mx-radar-label">
        Recall
      </text>
      <text x="8" y="96" textAnchor="start" className="mx-radar-label">
        F1
      </text>

      {/* fill */}
      <polygon points={pts} className="mx-radar-poly" />
    </svg>
  );
}

export default function ModelsPage() {
  const [summary, setSummary] = useState<ModelsSummaryResponse | null>(null);
  const [metrics, setMetrics] = useState<ModelsMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedA, setSelectedA] = useState<string>("");
  const [selectedB, setSelectedB] = useState<string>("");

  const [dxCompare, setDxCompare] = useState<string>("");

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getModelsSummary(), api.getModelsMetrics()])
      .then(([s, m]) => {
        setSummary(s);
        setMetrics(m);
        setError(null);

        const rb = s.models.find((x) => x.id === "rule_based")?.id ?? s.models[0]?.id ?? "";
        const rf = s.models.find((x) => x.id === "ml_rf")?.id ?? s.models[1]?.id ?? rb;
        setSelectedA(rb);
        setSelectedB(rf);
      })
      .catch((e: any) => {
        console.error(e);
        setError(e?.message || "Failed to load model information");
      })
      .finally(() => setLoading(false));
  }, []);

  const modelById = (id: string) => summary?.models.find((m) => m.id === id);
  const overallById = (id: string) => metrics?.overall.find((m) => m.model_id === id);

  const mA = modelById(selectedA);
  const mB = modelById(selectedB);
  const oA = overallById(selectedA);
  const oB = overallById(selectedB);

  const focusIds = ["rule_based", "ml_logreg", "ml_rf"];
  const focusOveralls = useMemo(() => {
    if (!summary || !metrics) return [];
    return focusIds
      .map((id) => {
        const ov = metrics.overall.find((x) => x.model_id === id);
        const nm = summary.models.find((x) => x.id === id)?.display_name ?? id;
        return ov ? { ...ov, name: nm } : null;
      })
      .filter(Boolean) as Array<ModelOverallMetrics & { name: string }>;
  }, [summary, metrics]);

  const perDx: DiagnosisMetricsBlock[] = useMemo(() => metrics?.per_diagnosis || [], [metrics]);
  const dxOptions = useMemo(() => {
    const all = perDx.map((x) => x.diagnosis).filter(Boolean);
    return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b));
  }, [perDx]);

  useEffect(() => {
    if (!dxCompare && dxOptions.length) {
      setDxCompare(dxOptions.includes("COVID-19") ? "COVID-19" : dxOptions[0]);
    }
  }, [dxCompare, dxOptions]);

  const dxRow = useMemo(() => {
    if (!dxCompare) return null;
    return perDx.find((r) => r.diagnosis === dxCompare) || null;
  }, [perDx, dxCompare]);

  const supervisorInsight = [
    "This page compares explainable rule-based reasoning with supervised machine learning baselines to support educational training, transparency, and reflective learning.",
    "Measured on a deterministic synthetic 720/180 split generated from the same teaching templates. The comparison is illustrative of the methods, not clinically independent or validated.",
  ];

  const selectedTeachingModel = summary?.models.find((x) => x.id === "rule_based")?.display_name || "Rule-Based Engine";

  if (loading) {
    return <div className="mx-page"><div className="mx-container">Loading…</div>{cssBlock()}</div>;
  }
  if (error) {
    return (
      <div className="mx-page">
        <div className="mx-container mx-card mx-card-pad">
          <div className="mx-title">Models &amp; Explainability Dashboard</div>
          <div className="mx-error">Error: {error}</div>
        </div>
        {cssBlock()}
      </div>
    );
  }
  if (!summary || !metrics) {
    return (
      <div className="mx-page">
        <div className="mx-container mx-card mx-card-pad">No model information available.</div>
        {cssBlock()}
      </div>
    );
  }

  return (
    <div className="mx-page">
      <div className="mx-container">
        {/* Title */}
        <div className="mx-header">
          <h1 className="mx-title">Models &amp; Explainability Dashboard</h1>
        </div>

        {/* Supervisor insight */}
        <div className="mx-card mx-info">
          <div className="mx-card-row">
            <div className="mx-icon mx-icon-info">ℹ</div>
            <div className="mx-card-body">
              <div className="mx-card-h">Supervisor insight:</div>
              <ul className="mx-bullets">
                {supervisorInsight.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Selected teaching model */}
        <div className="mx-card mx-gold">
          <div className="mx-card-row">
            <div className="mx-icon mx-icon-gold">🏆</div>
            <div className="mx-card-body">
              <div className="mx-card-h">
                Selected teaching model: <span className="mx-strong">{selectedTeachingModel}</span>
              </div>
              <div className="mx-muted">
                Active in training because it is transparent; the ML models are offline baselines, not deployed predictors.
              </div>
            </div>
          </div>
        </div>

        {/* Compare row */}
        <div className="mx-card mx-card-pad">
          <div className="mx-compare">
            <div className="mx-compare-left">
              <div className="mx-card-h">Choose two models to compare side-side:</div>
            </div>

            <div className="mx-compare-right">
              <div className="mx-selects">
                <select className="mx-select" value={selectedA} onChange={(e) => setSelectedA(e.target.value)}>
                  {summary.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>

                <select className="mx-select" value={selectedB} onChange={(e) => setSelectedB(e.target.value)}>
                  {summary.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mx-chips">
                <span className="mx-chip">
                  <span className="mx-chip-dot mx-chip-rule">R</span>
                  {mA?.display_name || "—"}
                </span>
                <span className="mx-chip">
                  <span className="mx-chip-dot mx-chip-ml">M</span>
                  {mB?.display_name || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Performance metrics */}
        <div className="mx-card">
          <div className="mx-card-pad">
            <div className="mx-section-h">Synthetic holdout performance (macro precision, recall, F1)</div>

            <div className="mx-metrics-grid">
              {/* Radar */}
              <div className="mx-metrics-left">
                <div className="mx-radar-wrap">
                  <SmallRadar
                    a={oA?.accuracy ?? 0}
                    p={oA?.precision ?? 0}
                    r={oA?.recall ?? 0}
                    f={oA?.f1 ?? 0}
                  />
                  <div className="mx-radar-note">Quick visual metric:</div>
                  <select
                    className="mx-select mx-select-sm"
                    value={dxCompare || ""}
                    onChange={(e) => setDxCompare(e.target.value)}
                  >
                    {dxOptions.map((dx) => (
                      <option key={dx} value={dx}>
                        {dx}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="mx-metrics-right">
                <div className="mx-metrics-head">
                  <div />
                  <div className="mx-mh">{tone("accuracy").label}</div>
                  <div className="mx-mh">{tone("precision").label}</div>
                  <div className="mx-mh">{tone("recall").label}</div>
                  <div className="mx-mh">{tone("f1").label}</div>
                  <div />
                </div>

                <div className="mx-metrics-table">
                  {focusOveralls.map((row) => (
                    <div key={row.model_id} className="mx-metrics-row">
                      <div className="mx-model-name">{row.name}</div>

                      <div className={`mx-mval ${tone("accuracy").cls}`}>{formatPct1(row.accuracy)}</div>
                      <div className={`mx-mval ${tone("precision").cls}`}>{formatPct1(row.precision)}</div>
                      <div className={`mx-mval ${tone("recall").cls}`}>{formatPct1(row.recall)}</div>
                      <div className={`mx-mval ${tone("f1").cls}`}>{formatPct1(row.f1)}</div>

                      <div className="mx-dots">
                        <span className="mx-dot" />
                        <span className="mx-dot" />
                        <span className="mx-dot" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mx-footnote">
                  Select different models above to update this comparison table.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Evaluation highlights */}
        <div className="mx-card mx-card-pad">
          <div className="mx-section-h">Evaluation highlights:</div>

          <div className="mx-eval-grid">
            {/* Left column */}
            <div className="mx-eval-left">
              <div className="mx-mini">
                <div className="mx-mini-h">Compare diagnosis</div>
                <div className="mx-mini-row">
                  <select
                    className="mx-select mx-select-sm"
                    value={dxCompare || ""}
                    onChange={(e) => setDxCompare(e.target.value)}
                  >
                    {dxOptions.map((dx) => (
                      <option key={dx} value={dx}>
                        {dx}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mx-compare-box">
                  <div className="mx-compare-title">{dxCompare || "—"}</div>
                  <div className="mx-compare-cols">
                    {focusIds.map((id) => {
                      const mdl = summary.models.find((x) => x.id === id)?.display_name || id;
                      const mm = dxRow?.metrics.find((x) => x.model_id === id);
                      return (
                        <div key={id} className="mx-compare-col">
                          <div className="mx-compare-l">{mdl}</div>
                          <div className="mx-compare-v">{mm ? formatPct0(mm.accuracy) : "—"}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mx-mini">
                <div className="mx-mini-h">Per-class recall on synthetic holdout</div>
                <div className="mx-list">
                  {perDx.slice(0, 14).map((r) => {
                    const rb = r.metrics.find((x) => x.model_id === "rule_based")?.accuracy;
                    return (
                      <div key={r.diagnosis} className="mx-list-row">
                        <div className="mx-list-name">{r.diagnosis}</div>
                        <div className="mx-pill">{formatPct0(rb)}</div>
                      </div>
                    );
                  })}
                  {perDx.length > 14 && (
                    <div className="mx-list-more">…and {perDx.length - 14} more</div>
                  )}
                </div>
              </div>
            </div>

            {/* Right column */}
            <div className="mx-eval-right">
              <div className="mx-mini">
                <div className="mx-mini-h">Model</div>
                <div className="mx-mini-table">
                  {focusIds.map((id) => {
                    const mdl = summary.models.find((x) => x.id === id);
                    if (!mdl) return null;
                    return (
                      <div key={id} className="mx-mini-tr">
                        <div className="mx-mini-td mx-mini-model">{mdl.display_name}</div>
                        <div className="mx-mini-td">
                          <span>{id === "rule_based" ? "Interactive" : "Offline"}</span>
                        </div>
                        <div className="mx-mini-td mx-mini-note">{mdl.notes || "—"}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mx-mini">
                <div className="mx-mini-h">Metric distribution (overall)</div>
                <SimpleBars data={focusOveralls} />
                <div className="mx-legend">
                  <span><i className="mx-leg-dot mx-leg-a" />Accuracy</span>
                  <span><i className="mx-leg-dot mx-leg-p" />Precision</span>
                  <span><i className="mx-leg-dot mx-leg-r" />Recall</span>
                  <span><i className="mx-leg-dot mx-leg-f" />F1</span>
                </div>
              </div>

              <div className="mx-mini">
                <div className="mx-mini-h">Ethical alignment</div>
                <ul className="mx-checks">
                  <li>✓ Explainability (transparent rules)</li>
                  <li>✓ Human-in-the-loop</li>
                  <li>✓ Synthetic data only</li>
                  <li>✓ No automated clinical decisions</li>
                </ul>
              </div>

              <div className="mx-mini">
                <div className="mx-mini-h">Future-work</div>
                <ul className="mx-checks">
                  <li>○ Hybrid model (rules + ML)</li>
                  <li>○ Real confidence calibration metrics (e.g., ECE/RCE) when available</li>
                  <li>○ Prospective evaluation with student cohorts</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Embedded CSS */}
        {cssBlock()}
      </div>
    </div>
  );
}

/* --------------------------- */
/* Simple bar chart (CSS only) */
/* --------------------------- */

function SimpleBars({
  data,
}: {
  data: Array<ModelOverallMetrics & { name: string }>;
}) {
  // Bars per model: show Accuracy, Precision, Recall, F1 as grouped bars
  const items: Array<{ key: MetricKey; label: string }> = [
    { key: "accuracy", label: "Accuracy" },
    { key: "precision", label: "Precision" },
    { key: "recall", label: "Recall" },
    { key: "f1", label: "F1" },
  ];

  return (
    <div className="mx-bars">
      {data.map((m) => (
        <div key={m.model_id} className="mx-bars-row">
          <div className="mx-bars-name">{m.name}</div>
          <div className="mx-bars-group">
            {items.map((it) => {
              const v = (m as any)[it.key] as number | undefined;
              const pct = v == null ? 0 : Math.max(0, Math.min(1, v));
              return (
                <div key={it.key} className={`mx-bar ${tone(it.key).soft}`}>
                  <div className={`mx-bar-fill ${tone(it.key).cls}`} style={{ width: `${pct * 100}%`, backgroundColor: ["#334155","#1f6feb","#16a34a","#7c3aed"][items.indexOf(it)] }} />
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="mx-bars-axis">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

/* --------------------------- */
/* Embedded CSS block          */
/* --------------------------- */
function cssBlock() {
  return (
    <style>{`
      .mx-page{
        background:#eef2f7;
        min-height:100vh;
        padding:24px 16px;
      }
      .mx-container{
        max-width:1020px;
        margin:0 auto;
      }
      .mx-header{
        margin-bottom:14px;
      }
      .mx-title{
        font-size:34px;
        line-height:1.2;
        font-weight:800;
        color:#1f2a44;
        letter-spacing:-0.02em;
      }
      .mx-error{ color:#b42318; font-weight:600; margin-top:12px; }

      .mx-card{
        background:#fff;
        border:1px solid #d9e2f1;
        border-radius:14px;
        box-shadow:0 1px 0 rgba(16,24,40,.03);
        margin-top:12px;
      }
      .mx-card-pad{ padding:16px 18px; }
      .mx-card-row{ display:flex; gap:12px; align-items:flex-start; padding:16px 18px; }
      .mx-card-body{ flex:1; }
      .mx-card-h{
        font-weight:800;
        color:#1f2a44;
        margin-bottom:6px;
      }
      .mx-muted{
        color:#4b5563;
        font-size:14px;
        line-height:1.45;
      }
      .mx-strong{ font-weight:900; }

      .mx-info{
        background:#eaf2ff;
        border-color:#cfe1ff;
      }
      .mx-gold{
        background:#fff3e6;
        border-color:#ffd8b3;
      }
      .mx-icon{
        width:34px;
        height:34px;
        border-radius:10px;
        display:flex;
        align-items:center;
        justify-content:center;
        font-weight:900;
        flex:0 0 auto;
      }
      .mx-icon-info{ background:#1f6feb; color:#fff; }
      .mx-icon-gold{ background:#f59e0b; color:#fff; }

      .mx-bullets{
        margin:0;
        padding-left:18px;
        color:#2b3a55;
        font-size:14px;
        line-height:1.55;
      }

      .mx-compare{
        display:grid;
        grid-template-columns: 1fr 1.35fr;
        gap:12px;
        align-items:center;
      }
      .mx-compare-left .mx-card-h{ margin:0; }
      .mx-selects{
        display:grid;
        grid-template-columns:1fr 1fr;
        gap:10px;
      }
      .mx-select{
        border:1px solid #cdd7ea;
        background:#fff;
        border-radius:10px;
        padding:10px 12px;
        font-weight:700;
        color:#24324b;
        outline:none;
      }
      .mx-select:focus{ border-color:#86b7ff; box-shadow:0 0 0 3px rgba(31,111,235,.15); }
      .mx-select-sm{ padding:8px 10px; border-radius:10px; font-size:13px; }
      .mx-chips{
        margin-top:10px;
        display:flex;
        gap:10px;
        flex-wrap:wrap;
      }
      .mx-chip{
        display:inline-flex;
        align-items:center;
        gap:8px;
        border:1px solid #d6deef;
        background:#f7f9fe;
        padding:7px 10px;
        border-radius:999px;
        font-weight:800;
        color:#24324b;
        font-size:13px;
      }
      .mx-chip-dot{
        width:20px;
        height:20px;
        border-radius:6px;
        display:flex;
        align-items:center;
        justify-content:center;
        font-size:12px;
        font-weight:900;
        color:#fff;
      }
      .mx-chip-rule{ background:#1f6feb; }
      .mx-chip-ml{ background:#0ea5a4; }

      .mx-section-h{
        font-weight:900;
        color:#1f2a44;
        margin-bottom:10px;
      }

      .mx-metrics-grid{
        display:grid;
        grid-template-columns: 280px 1fr;
        gap:14px;
        align-items:stretch;
      }
      .mx-metrics-left{
        border:1px solid #d9e2f1;
        border-radius:12px;
        background:#f7f9fe;
        padding:12px;
      }
      .mx-radar-wrap{ display:flex; flex-direction:column; align-items:center; gap:8px; }
      .mx-radar{
        background:#fff;
        border:1px solid #d9e2f1;
        border-radius:12px;
      }
      .mx-radar-ring{
        fill:none;
        stroke:#cfd8ea;
        stroke-width:1;
      }
      .mx-radar-label{
        font-size:10px;
        fill:#334155;
        font-weight:700;
      }
      .mx-radar-poly{
        fill: rgba(31,111,235,0.18);
        stroke: rgba(31,111,235,0.75);
        stroke-width: 2;
      }
      .mx-radar-note{
        font-size:12px;
        font-weight:800;
        color:#334155;
        width:100%;
        text-align:left;
      }

      .mx-metrics-right{
        border:1px solid #d9e2f1;
        border-radius:12px;
        background:#fff;
        overflow:hidden;
      }
      .mx-metrics-head{
        display:grid;
        grid-template-columns: 160px repeat(4, 1fr) 48px;
        gap:0;
        background:#f2f6ff;
        border-bottom:1px solid #d9e2f1;
        padding:10px 12px;
        align-items:center;
      }
      .mx-mh{
        font-size:13px;
        font-weight:900;
        color:#2b3a55;
        text-align:center;
      }
      .mx-metrics-table{
        display:flex;
        flex-direction:column;
      }
      .mx-metrics-row{
        display:grid;
        grid-template-columns: 160px repeat(4, 1fr) 48px;
        padding:12px;
        align-items:center;
        border-bottom:1px solid #eef2f7;
      }
      .mx-model-name{
        font-weight:900;
        color:#24324b;
        font-size:13px;
      }
      .mx-mval{
        text-align:center;
        font-weight:900;
        font-size:16px;
      }
      .mx-dots{
        display:flex;
        justify-content:center;
        gap:6px;
      }
      .mx-dot{
        width:7px;height:7px;border-radius:99px;background:#8aa6d6;
        opacity:.9;
      }
      .mx-footnote{
        padding:10px 12px;
        font-size:12px;
        color:#60708e;
        background:#fbfcff;
      }

      /* metric colours */
      .mx-metric-acc{ color:#334155; }
      .mx-metric-pre{ color:#1f6feb; }
      .mx-metric-rec{ color:#16a34a; }
      .mx-metric-f1{ color:#7c3aed; }

      .mx-soft-acc{ background: #eef2f7; }
      .mx-soft-pre{ background: rgba(31,111,235,0.10); }
      .mx-soft-rec{ background: rgba(22,163,74,0.10); }
      .mx-soft-f1{ background: rgba(124,58,237,0.10); }

      /* Evaluation */
      .mx-eval-grid{
        display:grid;
        grid-template-columns: 1fr 1.1fr;
        gap:14px;
        margin-top:10px;
      }
      .mx-mini{
        border:1px solid #d9e2f1;
        border-radius:12px;
        background:#fff;
        padding:12px;
        margin-bottom:12px;
      }
      .mx-mini-h{
        font-weight:900;
        color:#1f2a44;
        margin-bottom:10px;
      }
      .mx-mini-row{ display:flex; gap:10px; align-items:center; }

      .mx-compare-box{
        border:1px solid #d9e2f1;
        border-radius:12px;
        background:#f7f9fe;
        padding:10px;
        margin-top:10px;
      }
      .mx-compare-title{
        font-weight:900;
        color:#1f2a44;
        margin-bottom:10px;
      }
      .mx-compare-cols{
        display:grid;
        grid-template-columns: repeat(3, 1fr);
        gap:8px;
      }
      .mx-compare-col{
        background:#fff;
        border:1px solid #d9e2f1;
        border-radius:10px;
        padding:10px;
      }
      .mx-compare-l{ font-size:12px; color:#60708e; font-weight:800; }
      .mx-compare-v{ font-size:16px; color:#24324b; font-weight:900; margin-top:4px; }

      .mx-list{
        display:flex;
        flex-direction:column;
        gap:8px;
        max-height:360px;
        overflow:auto;
        padding-right:4px;
      }
      .mx-list-row{
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:10px;
      }
      .mx-list-name{ font-weight:800; color:#24324b; font-size:13px; }
      .mx-pill{
        font-weight:900;
        color:#1f6feb;
        background:#eaf2ff;
        border:1px solid #cfe1ff;
        border-radius:999px;
        padding:4px 8px;
        font-size:12px;
      }
      .mx-list-more{ color:#60708e; font-size:12px; margin-top:6px; }

      .mx-mini-table{
        display:flex;
        flex-direction:column;
        gap:8px;
      }
      .mx-mini-tr{
        display:grid;
        grid-template-columns: 1fr 120px 1.2fr;
        gap:10px;
        align-items:center;
        border:1px solid #eef2f7;
        border-radius:10px;
        padding:10px;
        background:#fbfcff;
      }
      .mx-mini-model{ font-weight:900; color:#24324b; }
      .mx-mini-note{ color:#60708e; font-size:12px; font-weight:700; }

      .mx-stars{ display:inline-flex; gap:2px; }
      .mx-star{ font-size:14px; }
      .mx-star-on{ color:#f59e0b; }
      .mx-star-off{ color:#d1d5db; }

      .mx-bars{
        border:1px solid #eef2f7;
        border-radius:12px;
        padding:10px;
        background:#fbfcff;
      }
      .mx-bars-row{
        display:grid;
        grid-template-columns: 140px 1fr;
        gap:10px;
        align-items:center;
        margin-bottom:10px;
      }
      .mx-bars-name{
        font-size:12px;
        font-weight:900;
        color:#24324b;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .mx-bars-group{
        display:grid;
        grid-template-columns: repeat(4, 1fr);
        gap:8px;
      }
      .mx-bar{
        height:10px;
        border-radius:999px;
        overflow:hidden;
        border:1px solid #e5eaf5;
      }
      .mx-bar-fill{
        height:100%;
        border-radius:999px;
      }
      .mx-bars-axis{
        display:flex;
        justify-content:space-between;
        font-size:11px;
        color:#60708e;
        font-weight:800;
        margin-top:6px;
      }

      .mx-legend{
        margin-top:10px;
        display:flex;
        gap:14px;
        flex-wrap:wrap;
        font-size:12px;
        font-weight:800;
        color:#60708e;
      }
      .mx-leg-dot{
        width:10px;height:10px;border-radius:99px;display:inline-block;margin-right:6px;
      }
      .mx-leg-a{ background:#334155; }
      .mx-leg-p{ background:#1f6feb; }
      .mx-leg-r{ background:#16a34a; }
      .mx-leg-f{ background:#7c3aed; }

      .mx-checks{
        margin:0;
        padding-left:18px;
        color:#2b3a55;
        font-size:13px;
        line-height:1.55;
        font-weight:700;
      }

      @media (max-width: 980px){
        .mx-metrics-grid{ grid-template-columns: 1fr; }
        .mx-compare{ grid-template-columns:1fr; }
        .mx-eval-grid{ grid-template-columns:1fr; }
        .mx-metrics-head, .mx-metrics-row{
          grid-template-columns: 1fr repeat(4, 1fr);
        }
        .mx-dots{ display:none; }
      }
    `}</style>
  );
}
