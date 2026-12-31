// src/pages/SupervisorPerformancePage.tsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, StudentPerformanceEntry } from "../api";

function clampPct(v: any): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

type Status = "competent" | "developing" | "needs_support";

function statusFromAgreement(acc: number): Status {
  if (acc >= 70) return "competent";
  if (acc >= 50) return "developing";
  return "needs_support";
}

function statusLabel(s: Status) {
  if (s === "competent") return "Competent";
  if (s === "developing") return "Developing";
  return "Needs support";
}

// ✅ IMPORTANT: set this to your real Case Review Queue route
const REVIEW_QUEUE_PATH = "/supervisor/review-queue";

export default function SupervisorPerformancePage() {
  const navigate = useNavigate();

  const [rows, setRows] = useState<StudentPerformanceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // keep your current sort (unchanged)
  const [sortBy, setSortBy] = useState<"accuracy_desc" | "risk_desc">(
    "accuracy_desc"
  );

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getSupervisorPerformance();
        if (res && Array.isArray(res.students)) {
          setRows(res.students);
        } else {
          setError("Unexpected response from server");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load student performance");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const renderFlags = (count: number) => {
    if (!count) return <span>0</span>;
    return (
      <span aria-label={`${count} red flags`}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="perf-flag">
            🚩
          </span>
        ))}
      </span>
    );
  };

  const computed = useMemo(() => {
    const totalStudents = rows.length;

    const avgAgreement =
      totalStudents === 0
        ? 0
        : Math.round(
            (rows.reduce((sum, r) => sum + clampPct(r.stats?.accuracy), 0) /
              totalStudents) *
              10
          ) / 10;

    const atRiskCount = rows.filter((r) => clampPct(r.stats?.accuracy) <= 50)
      .length;

    const sorted = [...rows].sort((a, b) => {
      const aAcc = clampPct(a.stats?.accuracy);
      const bAcc = clampPct(b.stats?.accuracy);

      if (sortBy === "risk_desc") {
        if (aAcc !== bAcc) return aAcc - bAcc;
        return (
          clampPct(b.stats?.avg_confidence) - clampPct(a.stats?.avg_confidence)
        );
      }

      if (aAcc !== bAcc) return bAcc - aAcc;
      return (
        clampPct(b.stats?.avg_confidence) - clampPct(a.stats?.avg_confidence)
      );
    });

    return { totalStudents, avgAgreement, atRiskCount, sorted };
  }, [rows, sortBy]);

  // ✅ ONLY CHANGE: navigate to Case Review Queue + filter param
  function onViewCases(email: string) {
    if (!email || email === "-") return;
    const qs = new URLSearchParams({ student: email });
    navigate(`${REVIEW_QUEUE_PATH}?${qs.toString()}`);
  }

  return (
    <div className="page">
      <h1 className="page-title">Student Performance Overview</h1>
      <p className="page-intro">
        High-level view of how students are performing in <strong>Training Mode</strong>.
        Use this to identify who needs support and who is ready for more complex cases.
      </p>

      {loading && <p>Loading student performance…</p>}
      {error && !loading && <p className="error">{error}</p>}

      {!loading && !error && rows.length === 0 && (
        <p>
          No student performance data yet. Ask students to complete Training Mode cases.
        </p>
      )}

      {!loading && !error && rows.length > 0 && (
        <>
          {/* Summary strip + teaching note (unchanged) */}
          <div className="sp-top">
            <div className="sp-summary">
              <div className="sp-sum-card">
                <div className="sp-sum-icon" aria-hidden="true">
                  🎓
                </div>
                <div className="sp-sum-body">
                  <div className="sp-sum-k">Total students</div>
                  <div className="sp-sum-v">{computed.totalStudents}</div>
                </div>
              </div>

              <div className="sp-sum-card">
                <div className="sp-sum-icon info" aria-hidden="true">
                  📈
                </div>
                <div className="sp-sum-body">
                  <div className="sp-sum-k">Avg. agreement</div>
                  <div className="sp-sum-v">{computed.avgAgreement}%</div>
                </div>
              </div>

              <div className="sp-sum-card">
                <div className="sp-sum-icon warn" aria-hidden="true">
                  👥
                </div>
                <div className="sp-sum-body">
                  <div className="sp-sum-k">Students at risk</div>
                  <div className="sp-sum-v">{computed.atRiskCount} ≤ 50%</div>
                </div>
              </div>
            </div>

            <div className="sp-note">
              <div className="sp-note-h">
                <span className="sp-note-dot" aria-hidden="true">
                  i
                </span>
                Teaching note
              </div>
              <div className="sp-note-t">
                This table is used to identify learners in need of support early on to
                ensure timely intervention and personalized teaching.
              </div>
            </div>
          </div>

          {/* Controls (unchanged) */}
          <div className="sp-controls">
            <div className="sp-control">
              <label className="sp-control-label">Sort:</label>
              <select
                className="sp-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="accuracy_desc">Highest agreement</option>
                <option value="risk_desc">Most at risk</option>
              </select>
            </div>
          </div>

          {/* Table (unchanged) */}
          <div className="card">
            <table className="perf-table sp-table">
              <thead>
                <tr>
                  <th>Student Email</th>
                  <th>Status</th>
                  <th className="sp-right">Attempts</th>
                  <th className="sp-right">Matches</th>
                  <th>Agreement</th>
                  <th>Avg Confidence</th>
                  <th className="sp-right">Red Flags</th>
                  <th className="sp-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {computed.sorted.map((entry) => {
                  const email = entry.student?.email || "-";
                  const attempts = Number(entry.stats?.total_attempts || 0);
                  const correct = Number(entry.stats?.correct_attempts || 0);
                  const acc = clampPct(entry.stats?.accuracy);
                  const conf = clampPct(entry.stats?.avg_confidence);
                  const flags = Number(entry.stats?.red_flags || 0);

                  const st = statusFromAgreement(acc);
                  const overConfident = conf > acc + 10;

                  return (
                    <tr key={entry.student.id} className={`sp-row sp-${st}`}>
                      <td>
                        <a href={`mailto:${email}`} className="perf-email sp-email">
                          {email}
                        </a>
                      </td>

                      <td>
                        <span className={`sp-badge sp-badge-${st}`}>
                          {statusLabel(st)}
                        </span>
                      </td>

                      <td className="sp-right">{attempts}</td>
                      <td className="sp-right">{correct}</td>

                      <td className="sp-cell-metric">
                        <span className={`sp-pct sp-pct-${st}`}>
                          {acc.toFixed(0)}%
                        </span>
                        <div className="sp-bar">
                          <div className="sp-track" />
                          <div
                            className={`sp-fill sp-fill-${st}`}
                            style={{ width: `${acc}%` }}
                          />
                        </div>
                      </td>

                      <td className="sp-cell-metric">
                        <span
                          className={`sp-pct ${overConfident ? "sp-pct-warn" : ""}`}
                        >
                          {conf.toFixed(0)}%
                        </span>
                        <div className="sp-bar">
                          <div className="sp-track" />
                          <div
                            className={`sp-fill ${
                              overConfident ? "sp-fill-warn" : "sp-fill-conf"
                            }`}
                            style={{ width: `${conf}%` }}
                          />
                        </div>
                      </td>

                      <td className="sp-right">{renderFlags(flags)}</td>

                      <td className="sp-actions">
                        <button
                          className="sp-btn sp-btn-primary"
                          onClick={() => onViewCases(email)}
                          disabled={email === "-"}
                          title="Open Case Review Queue filtered to this student"
                        >
                          View cases <span aria-hidden="true">›</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <p className="tip sp-foot">
              This table supports competency-based supervision by summarising student
              accuracy, self-reported confidence, and flagged learning risks.
            </p>
          </div>
        </>
      )}

      {/* -------- INLINE CSS -------- */}
      <style>{`
        .page { padding: 24px; }
        .page-title { font-size: 1.6rem; font-weight: 800; margin-bottom: 4px; }
        .page-intro { margin-bottom: 16px; color: #444; }

        .card {
          background: #ffffff;
          border-radius: 12px;
          padding: 16px 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }

        .sp-top {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 14px;
          align-items: stretch;
          margin-bottom: 12px;
        }
        @media (max-width: 980px) { .sp-top { grid-template-columns: 1fr; } }

        .sp-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          background: #fff;
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }
        @media (max-width: 980px) { .sp-summary { grid-template-columns: 1fr; } }

        .sp-sum-card {
          display: flex;
          gap: 10px;
          align-items: center;
          border: 1px solid #eef1f6;
          border-radius: 12px;
          padding: 10px 12px;
          background: #fbfcff;
        }

        .sp-sum-icon {
          width: 36px; height: 36px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 10px;
          background: #eef2ff; color: #1e3a8a;
          font-size: 18px;
        }
        .sp-sum-icon.info { background: #ecfeff; color: #0e7490; }
        .sp-sum-icon.warn { background: #fff7ed; color: #9a3412; }

        .sp-sum-k { font-size: 0.82rem; color: #5b6472; margin-bottom: 2px; }
        .sp-sum-v { font-weight: 900; font-size: 1.1rem; color: #111827; line-height: 1.1; }

        .sp-note {
          background: #fff;
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
          border: 1px solid #eef1f6;
        }
        .sp-note-h {
          font-weight: 800; color: #111827;
          display: flex; gap: 8px; align-items: center;
          margin-bottom: 6px;
        }
        .sp-note-dot {
          width: 18px; height: 18px; border-radius: 999px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 12px;
          background: #e0f2fe; color: #075985;
          border: 1px solid #bae6fd;
        }
        .sp-note-t { font-size: 0.9rem; color: #4b5563; line-height: 1.35; }

        .sp-controls { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 12px; }
        .sp-control {
          display: flex; align-items: center; gap: 8px;
          background: #fff; border: 1px solid #eef1f6;
          border-radius: 12px; padding: 8px 10px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.06);
        }
        .sp-control-label { font-size: 0.86rem; color: #6b7280; }
        .sp-select {
          border: 1px solid #e5e7eb; background: #fff;
          border-radius: 10px; padding: 6px 10px;
          font-size: 0.9rem; outline: none;
        }
        .sp-select:focus {
          border-color: #93c5fd;
          box-shadow: 0 0 0 3px rgba(59,130,246,0.12);
        }

        .perf-table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
        .perf-table th, .perf-table td {
          padding: 10px 10px; text-align: left;
          border-bottom: 1px solid #eef1f6; vertical-align: middle;
        }
        .perf-table th { background: #f5f7fb; font-weight: 700; color: #374151; font-size: 0.9rem; }

        .perf-email { color: #1e6fd9; text-decoration: none; }
        .perf-email:hover { text-decoration: underline; }

        .sp-right { text-align: right; font-variant-numeric: tabular-nums; }
        .sp-actions-col { min-width: 160px; }
        .sp-email { font-weight: 600; }

        .sp-row { position: relative; }
        .sp-row::before {
          content: ""; position: absolute; left: 0; top: 0; bottom: 0;
          width: 4px; border-radius: 8px; opacity: 0.85;
        }
        .sp-competent::before { background: #22c55e; }
        .sp-developing::before { background: #f59e0b; }
        .sp-needs_support::before { background: #ef4444; }

        .sp-badge {
          display: inline-flex; align-items: center;
          font-size: 0.78rem; padding: 4px 10px; border-radius: 999px;
          border: 1px solid transparent; font-weight: 800;
        }
        .sp-badge-competent { background: #ecfdf5; border-color: #bbf7d0; color: #14532d; }
        .sp-badge-developing { background: #fff7ed; border-color: #fed7aa; color: #7c2d12; }
        .sp-badge-needs_support { background: #fef2f2; border-color: #fecaca; color: #7f1d1d; }

        .sp-cell-metric { min-width: 220px; }
        .sp-pct {
          display: inline-block; width: 52px;
          font-weight: 900; margin-right: 10px;
          font-variant-numeric: tabular-nums; color: #111827;
        }
        .sp-pct-competent { color: #14532d; }
        .sp-pct-developing { color: #7c2d12; }
        .sp-pct-needs_support { color: #7f1d1d; }
        .sp-pct-warn { color: #9a3412; }

        .sp-bar {
          display: inline-block; vertical-align: middle;
          position: relative; width: 140px; height: 8px;
          border-radius: 999px; overflow: hidden;
          background: #eef2f7;
        }
        .sp-track { position: absolute; inset: 0; background: #eef2f7; }
        .sp-fill {
          position: absolute; left: 0; top: 0; bottom: 0;
          border-radius: 999px; width: 0%;
        }
        .sp-fill-competent { background: #22c55e; }
        .sp-fill-developing { background: #f59e0b; }
        .sp-fill-needs_support { background: #ef4444; }
        .sp-fill-conf { background: #16a34a; opacity: 0.8; }
        .sp-fill-warn { background: #f59e0b; opacity: 0.85; }

        .sp-actions { display: flex; gap: 10px; align-items: center; }
        .sp-btn {
          border: 1px solid transparent; border-radius: 12px;
          padding: 8px 12px; font-weight: 900;
          cursor: pointer; font-size: 0.9rem; line-height: 1;
          transition: transform 0.05s ease, box-shadow 0.12s ease, opacity 0.12s ease;
          user-select: none; white-space: nowrap;
        }
        .sp-btn:active { transform: translateY(1px); }
        .sp-btn-primary {
          background: #1f4db8; color: #fff;
          box-shadow: 0 6px 14px rgba(31,77,184,0.18);
        }
        .sp-btn-primary:hover { box-shadow: 0 8px 18px rgba(31,77,184,0.22); }
        .sp-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }

        .perf-flag { margin-right: 2px; font-size: 1rem; }
        .tip, .sp-foot { margin-top: 12px; font-size: 0.85rem; color: #555; }
        .error { color: #b91c1c; }
      `}</style>
    </div>
  );
}
