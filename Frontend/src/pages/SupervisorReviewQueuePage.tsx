// src/pages/SupervisorReviewQueuePage.tsx
import { useEffect, useMemo, useState } from "react";
import { api, ReviewQueueItem } from "../api";

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

function clampPct(n: any): number | null {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return Math.max(0, Math.min(100, v));
}

function calcConfidenceGap(studentConf: any, aiConf: any): number | null {
  const s = clampPct(studentConf);
  const a = clampPct(aiConf);
  if (s === null || a === null) return null;
  // Positive means AI more confident than student; negative means student more confident than AI
  return Math.round((a - s) * 10) / 10;
}

type Severity = "low" | "medium" | "high";

function severityFromItem(item: ReviewQueueItem): Severity {
  const mismatch =
    (item.student_diagnosis || "").trim().toLowerCase() !==
    (item.ai_diagnosis || "").trim().toLowerCase();

  const gap = calcConfidenceGap(item.student_confidence, item.ai_confidence);
  const absGap = gap === null ? 0 : Math.abs(gap);

  // You can tweak thresholds to suit your evaluation narrative
  if (mismatch && absGap >= 30) return "high";
  if (mismatch && absGap >= 15) return "medium";
  return "low";
}

function severityLabel(s: Severity) {
  if (s === "high") return "High";
  if (s === "medium") return "Medium";
  return "Low";
}

export default function SupervisorReviewQueuePage() {
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- UI state for enhancements ---
  const [showMode, setShowMode] = useState<"mismatch" | "all">("mismatch");
  const [dateMode, setDateMode] = useState<"latest" | "all">("latest");
  const [sortMode, setSortMode] = useState<"gap_desc" | "recent_desc">(
    "gap_desc"
  );
  const [flaggedIds, setFlaggedIds] = useState<Set<number | string>>(
    () => new Set()
  );
  const [reviewing, setReviewing] = useState<ReviewQueueItem | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getSupervisorReviewQueue();
        if (res && res.success && Array.isArray(res.items)) {
          setItems(res.items);
        } else {
          setError("Unexpected response from /supervisor/review-queue");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load review queue");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const enhanced = useMemo(() => {
    return items.map((it) => {
      const studentConf = clampPct(it.student_confidence);
      const aiConf = clampPct(it.ai_confidence);
      const gap = calcConfidenceGap(it.student_confidence, it.ai_confidence);
      const mismatch =
        (it.student_diagnosis || "").trim().toLowerCase() !==
        (it.ai_diagnosis || "").trim().toLowerCase();
      const sev = severityFromItem(it);
      return {
        it,
        studentConf,
        aiConf,
        gap,
        mismatch,
        sev,
      };
    });
  }, [items]);

  const filteredSorted = useMemo(() => {
    let arr = enhanced.slice();

    if (showMode === "mismatch") {
      arr = arr.filter((x) => x.mismatch);
    }

    if (dateMode === "latest") {
      // keep latest N, like the mock (quick and practical)
      arr = arr
        .slice()
        .sort((a, b) => {
          const ta = a.it.timestamp ? new Date(a.it.timestamp).getTime() : 0;
          const tb = b.it.timestamp ? new Date(b.it.timestamp).getTime() : 0;
          return tb - ta;
        })
        .slice(0, 10);
    }

    if (sortMode === "gap_desc") {
      arr.sort((a, b) => {
        const ga = a.gap === null ? -999 : Math.abs(a.gap);
        const gb = b.gap === null ? -999 : Math.abs(b.gap);
        if (gb !== ga) return gb - ga;

        const ta = a.it.timestamp ? new Date(a.it.timestamp).getTime() : 0;
        const tb = b.it.timestamp ? new Date(b.it.timestamp).getTime() : 0;
        return tb - ta;
      });
    } else {
      // recent_desc
      arr.sort((a, b) => {
        const ta = a.it.timestamp ? new Date(a.it.timestamp).getTime() : 0;
        const tb = b.it.timestamp ? new Date(b.it.timestamp).getTime() : 0;
        return tb - ta;
      });
    }

    return arr;
  }, [enhanced, showMode, dateMode, sortMode]);

  const summary = useMemo(() => {
    const pending = filteredSorted.length;

    // Most common incorrect (AI diagnosis among mismatches)
    const freq = new Map<string, number>();
    for (const x of filteredSorted) {
      const key = (x.it.ai_diagnosis || "").trim() || "Unknown";
      freq.set(key, (freq.get(key) || 0) + 1);
    }
    let common = "-";
    let best = 0;
    for (const [k, v] of freq.entries()) {
      if (v > best) {
        best = v;
        common = k;
      }
    }

    // Average absolute confidence gap
    let sum = 0;
    let count = 0;
    for (const x of filteredSorted) {
      if (x.gap !== null) {
        sum += Math.abs(x.gap);
        count += 1;
      }
    }
    const avgGap = count ? Math.round((sum / count) * 10) / 10 : null;

    return { pending, common, avgGap };
  }, [filteredSorted]);

  function openReview(item: ReviewQueueItem) {
    setReviewing(item);
    setReviewNote("");
  }

  function closeReview() {
    setReviewing(null);
    setReviewNote("");
  }

  function markFlagged(attemptId: number | string) {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      next.add(attemptId);
      return next;
    });
  }

  function submitReviewNote() {
    // Frontend-only note (demo). If you add backend later, wire it here.
    closeReview();
  }

  return (
    <div className="page">
      <h1 className="page-title">Case Review Queue</h1>
      <p className="page-intro">
        Shows recent attempts that differ from the AI that may benefit from supervisor review.
        This is ideal for teaching discussions and reflective learning.
      </p>

      {loading && <p>Loading review queue…</p>}

      {error && !loading && <p className="error">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <p>
          No differing attempts waiting for review. Once students generate more mismatched
          diagnoses, they will show here.
        </p>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          {/* Summary strip + Teaching focus */}
          <div className="rq-top">
            <div className="rq-summary">
              <div className="rq-sum-card">
                <div className="rq-sum-icon" aria-hidden="true">
                  📄
                </div>
                <div className="rq-sum-body">
                  <div className="rq-sum-k">Total cases pending</div>
                  <div className="rq-sum-v">{summary.pending}</div>
                </div>
              </div>

              <div className="rq-sum-card">
                <div className="rq-sum-icon warn" aria-hidden="true">
                  ⚠️
                </div>
                <div className="rq-sum-body">
                  <div className="rq-sum-k">Common AI label in differing attempts</div>
                  <div className="rq-sum-v">{summary.common}</div>
                </div>
              </div>

              <div className="rq-sum-card">
                <div className="rq-sum-icon info" aria-hidden="true">
                  📊
                </div>
                <div className="rq-sum-body">
                  <div className="rq-sum-k">Avg. confidence gap</div>
                  <div className="rq-sum-v">
                    {summary.avgGap === null ? "-" : `${summary.avgGap}%`}
                  </div>
                </div>
              </div>
            </div>

            <div className="rq-focus">
              <div className="rq-focus-h">
                <span className="rq-focus-dot" aria-hidden="true">
                  i
                </span>
                Teaching focus
              </div>
              <div className="rq-focus-t">
                This queue highlights cases where student reasoning diverges from the AI
                model. These cases are intended for discussion, not grading.
              </div>
            </div>
          </div>

          {/* Filters row */}
          <div className="rq-filters">
            <div className="rq-filter">
              <label className="rq-filter-label">Show:</label>
              <select
                className="rq-select"
                value={showMode}
                onChange={(e) => setShowMode(e.target.value as any)}
              >
                <option value="mismatch">Diagnosis mismatch only</option>
                <option value="all">All items</option>
              </select>
            </div>

            <div className="rq-filter">
              <label className="rq-filter-label">Date:</label>
              <select
                className="rq-select"
                value={dateMode}
                onChange={(e) => setDateMode(e.target.value as any)}
              >
                <option value="latest">Latest</option>
                <option value="all">All</option>
              </select>
            </div>

            <div className="rq-filter">
              <label className="rq-filter-label">Sort by:</label>
              <select
                className="rq-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as any)}
              >
                <option value="gap_desc">Largest confidence gap</option>
                <option value="recent_desc">Most recent</option>
              </select>
            </div>
          </div>

          {/* Table */}
          {filteredSorted.length === 0 ? (
            <p className="rq-empty">
              No cases match your current filters.
            </p>
          ) : (
            <div className="card">
              <table className="rq-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Student</th>
                    <th>Student diagnosis</th>
                    <th>AI diagnosis</th>
                    <th>Confidence gap</th>
                    <th className="rq-right">Student conf.</th>
                    <th className="rq-right">AI conf.</th>
                    <th className="rq-actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSorted.map(({ it, gap, sev }) => {
                    const studentLabel = (it.student && it.student.email) || "-";
                    const gapText =
                      gap === null ? "-" : `${gap > 0 ? "+" : ""}${gap}%`;

                    const isFlagged = flaggedIds.has(it.attempt_id);

                    return (
                      <tr
                        key={it.attempt_id}
                        className={`rq-row rq-${sev}`}
                        title={`Severity: ${severityLabel(sev)}`}
                      >
                        <td className="rq-time">{formatDateTime(it.timestamp)}</td>

                        <td className="rq-student">
                          <div className="rq-student-line">{studentLabel}</div>
                          <span className={`rq-badge rq-badge-${sev}`}>
                            {severityLabel(sev)}
                          </span>
                        </td>

                        <td>{it.student_diagnosis || "-"}</td>
                        <td>{it.ai_diagnosis || "-"}</td>

                        <td className="rq-gap">
                          <div className="rq-gap-top">{gapText}</div>
                          <div className="rq-gap-bar" aria-hidden="true">
                            <span className={`rq-gap-fill rq-gap-${sev}`} />
                          </div>
                        </td>

                        <td className="rq-right">
                          {it.student_confidence !== null &&
                          it.student_confidence !== undefined
                            ? `${it.student_confidence}%`
                            : "-"}
                        </td>

                        <td className="rq-right">
                          {it.ai_confidence !== null && it.ai_confidence !== undefined
                            ? `${it.ai_confidence}%`
                            : "-"}
                        </td>

                        <td className="rq-actions">
                          <button
                            className="rq-btn rq-btn-primary"
                            onClick={() => openReview(it)}
                          >
                            Review <span aria-hidden="true">›</span>
                          </button>

                          <button
                            className="rq-btn rq-btn-danger"
                            disabled={isFlagged}
                            onClick={() => markFlagged(it.attempt_id)}
                            title={
                              isFlagged
                                ? "Already flagged"
                                : "Flag for discussion"
                            }
                          >
                            {isFlagged ? "Flagged" : "Flag"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <p className="rq-note">
                This table can be used as qualitative evidence in your evaluation chapter to
                analyse student–model disagreement and supervisory intervention.
              </p>
            </div>
          )}
        </>
      )}

      {/* Review modal */}
      {reviewing && (
        <div className="rq-modal-backdrop" role="dialog" aria-modal="true">
          <div className="rq-modal">
            <div className="rq-modal-h">
              <div>
                <div className="rq-modal-title">Review case</div>
                <div className="rq-modal-sub">
                  {reviewing.student?.email || "Student"} •{" "}
                  {formatDateTime(reviewing.timestamp)}
                </div>
              </div>
              <button className="rq-icon-btn" onClick={closeReview} aria-label="Close">
                ✕
              </button>
            </div>

            <div className="rq-modal-body">
              <div className="rq-modal-grid">
                <div className="rq-modal-k">Student diagnosis</div>
                <div className="rq-modal-v">{reviewing.student_diagnosis || "-"}</div>

                <div className="rq-modal-k">AI diagnosis</div>
                <div className="rq-modal-v">{reviewing.ai_diagnosis || "-"}</div>

                <div className="rq-modal-k">Student confidence</div>
                <div className="rq-modal-v">
                  {reviewing.student_confidence ?? "-"}%
                </div>

                <div className="rq-modal-k">AI confidence</div>
                <div className="rq-modal-v">{reviewing.ai_confidence ?? "-"}%</div>
              </div>

              <div className="rq-note-box">
                <div className="rq-note-box-h">Supervisor note (optional)</div>
                <textarea
                  className="rq-textarea"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Add a brief note for teaching discussion (frontend demo)."
                  rows={4}
                />
              </div>
            </div>

            <div className="rq-modal-actions">
              <button className="rq-btn rq-btn-ghost" onClick={closeReview}>
                Cancel
              </button>
              <button className="rq-btn rq-btn-primary" onClick={submitReviewNote}>
                Save note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------- INLINE CSS -------- */}
      <style>{`
        .page {
          padding: 24px;
        }

        .page-title {
          font-size: 1.6rem;
          font-weight: 700;
          margin-bottom: 4px;
        }

        .page-intro {
          margin-bottom: 16px;
          color: #444;
        }

        .card {
          background: #ffffff;
          border-radius: 12px;
          padding: 16px 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }

        /* ---- Top summary + teaching focus ---- */
        .rq-top {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 14px;
          align-items: stretch;
          margin-bottom: 12px;
        }

        @media (max-width: 980px) {
          .rq-top {
            grid-template-columns: 1fr;
          }
        }

        .rq-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          background: #fff;
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }

        @media (max-width: 980px) {
          .rq-summary {
            grid-template-columns: 1fr;
          }
        }

        .rq-sum-card {
          display: flex;
          gap: 10px;
          align-items: center;
          border: 1px solid #eef1f6;
          border-radius: 12px;
          padding: 10px 12px;
          background: #fbfcff;
        }

        .rq-sum-icon {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          background: #eef2ff;
          color: #1e3a8a;
          font-size: 18px;
        }
        .rq-sum-icon.warn { background: #fff7ed; color: #9a3412; }
        .rq-sum-icon.info { background: #ecfeff; color: #0e7490; }

        .rq-sum-k {
          font-size: 0.82rem;
          color: #5b6472;
          margin-bottom: 2px;
        }
        .rq-sum-v {
          font-weight: 800;
          font-size: 1.1rem;
          color: #111827;
          line-height: 1.1;
        }

        .rq-focus {
          background: #fff;
          border-radius: 12px;
          padding: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
          border: 1px solid #eef1f6;
        }

        .rq-focus-h {
          font-weight: 700;
          color: #111827;
          display: flex;
          gap: 8px;
          align-items: center;
          margin-bottom: 6px;
        }

        .rq-focus-dot {
          width: 18px;
          height: 18px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          background: #e0f2fe;
          color: #075985;
          border: 1px solid #bae6fd;
        }

        .rq-focus-t {
          font-size: 0.9rem;
          color: #4b5563;
          line-height: 1.35;
        }

        /* ---- Filters ---- */
        .rq-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
          margin-bottom: 12px;
        }

        .rq-filter {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #fff;
          border: 1px solid #eef1f6;
          border-radius: 12px;
          padding: 8px 10px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.06);
        }

        .rq-filter-label {
          font-size: 0.86rem;
          color: #6b7280;
        }

        .rq-select {
          border: 1px solid #e5e7eb;
          background: #fff;
          border-radius: 10px;
          padding: 6px 10px;
          font-size: 0.9rem;
          outline: none;
        }
        .rq-select:focus {
          border-color: #93c5fd;
          box-shadow: 0 0 0 3px rgba(59,130,246,0.12);
        }

        .rq-empty {
          color: #4b5563;
        }

        /* ---- Table ---- */
        .rq-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.95rem;
        }

        .rq-table th,
        .rq-table td {
          padding: 10px 10px;
          text-align: left;
          border-bottom: 1px solid #eef1f6;
          vertical-align: middle;
        }

        .rq-table th {
          background: #f5f7fb;
          font-weight: 700;
          color: #374151;
          font-size: 0.9rem;
        }

        .rq-time {
          font-size: 0.8rem;
          color: #555;
          white-space: nowrap;
        }

        .rq-student {
          font-size: 0.85rem;
          min-width: 190px;
        }

        .rq-student-line {
          font-weight: 600;
          color: #111827;
          margin-bottom: 6px;
        }

        .rq-right {
          text-align: right;
          min-width: 92px;
          font-variant-numeric: tabular-nums;
        }

        .rq-actions-col {
          text-align: left;
          min-width: 180px;
        }

        /* Row severity accent (left border) */
        .rq-row {
          position: relative;
        }
        .rq-row::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          border-radius: 8px;
        }
        .rq-low::before { background: #22c55e; opacity: 0.55; }
        .rq-medium::before { background: #f59e0b; opacity: 0.75; }
        .rq-high::before { background: #ef4444; opacity: 0.85; }

        /* Badges */
        .rq-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.75rem;
          padding: 3px 10px;
          border-radius: 999px;
          border: 1px solid transparent;
          font-weight: 700;
          width: fit-content;
        }
        .rq-badge-low { background: #ecfdf5; border-color: #bbf7d0; color: #14532d; }
        .rq-badge-medium { background: #fff7ed; border-color: #fed7aa; color: #7c2d12; }
        .rq-badge-high { background: #fef2f2; border-color: #fecaca; color: #7f1d1d; }

        /* Confidence gap */
        .rq-gap {
          min-width: 140px;
        }
        .rq-gap-top {
          font-weight: 700;
          color: #111827;
          font-variant-numeric: tabular-nums;
          margin-bottom: 6px;
        }
        .rq-gap-bar {
          width: 100%;
          height: 8px;
          border-radius: 999px;
          background: #eef2f7;
          overflow: hidden;
        }
        .rq-gap-fill {
          display: block;
          height: 100%;
          width: 65%;
          border-radius: 999px;
          background: #60a5fa;
          opacity: 0.9;
        }
        .rq-gap-low { background: #22c55e; }
        .rq-gap-medium { background: #f59e0b; }
        .rq-gap-high { background: #ef4444; }

        /* Buttons */
        .rq-actions {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .rq-btn {
          border: 1px solid transparent;
          border-radius: 12px;
          padding: 8px 12px;
          font-weight: 800;
          cursor: pointer;
          font-size: 0.9rem;
          line-height: 1;
          transition: transform 0.05s ease, box-shadow 0.12s ease, opacity 0.12s ease;
          user-select: none;
          white-space: nowrap;
        }
        .rq-btn:active { transform: translateY(1px); }

        .rq-btn-primary {
          background: #1f4db8;
          color: #fff;
          box-shadow: 0 6px 14px rgba(31,77,184,0.18);
        }
        .rq-btn-primary:hover { box-shadow: 0 8px 18px rgba(31,77,184,0.22); }

        .rq-btn-danger {
          background: #ef4444;
          color: #fff;
          box-shadow: 0 6px 14px rgba(239,68,68,0.18);
        }
        .rq-btn-danger:hover { box-shadow: 0 8px 18px rgba(239,68,68,0.22); }

        .rq-btn-ghost {
          background: #fff;
          color: #374151;
          border-color: #e5e7eb;
        }
        .rq-btn-ghost:hover {
          box-shadow: 0 8px 18px rgba(17,24,39,0.08);
        }

        .rq-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          box-shadow: none;
        }

        .rq-note {
          margin-top: 12px;
          font-size: 0.85rem;
          color: #555;
        }

        .error {
          color: #b91c1c;
        }

        /* ---- Modal ---- */
        .rq-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.45);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          z-index: 50;
        }

        .rq-modal {
          width: min(720px, 100%);
          background: #fff;
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.25);
          border: 1px solid #eef1f6;
          overflow: hidden;
        }

        .rq-modal-h {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          padding: 14px 16px;
          background: #f8fafc;
          border-bottom: 1px solid #eef1f6;
        }

        .rq-modal-title {
          font-weight: 900;
          color: #111827;
          font-size: 1.05rem;
        }
        .rq-modal-sub {
          color: #6b7280;
          font-size: 0.86rem;
          margin-top: 2px;
        }

        .rq-icon-btn {
          border: 1px solid #e5e7eb;
          background: #fff;
          border-radius: 12px;
          padding: 6px 10px;
          cursor: pointer;
          font-weight: 900;
          color: #374151;
        }

        .rq-modal-body {
          padding: 14px 16px;
        }

        .rq-modal-grid {
          display: grid;
          grid-template-columns: 160px 1fr;
          gap: 8px 12px;
          padding: 10px 12px;
          border: 1px solid #eef1f6;
          border-radius: 14px;
          background: #fbfcff;
          margin-bottom: 12px;
        }

        .rq-modal-k {
          color: #6b7280;
          font-weight: 700;
          font-size: 0.86rem;
        }
        .rq-modal-v {
          color: #111827;
          font-weight: 800;
        }

        .rq-note-box {
          border: 1px solid #eef1f6;
          border-radius: 14px;
          padding: 10px 12px;
          background: #fff;
        }

        .rq-note-box-h {
          font-weight: 900;
          margin-bottom: 8px;
          color: #111827;
          font-size: 0.92rem;
        }

        .rq-textarea {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 10px 12px;
          font-size: 0.95rem;
          outline: none;
          resize: vertical;
        }
        .rq-textarea:focus {
          border-color: #93c5fd;
          box-shadow: 0 0 0 3px rgba(59,130,246,0.12);
        }

        .rq-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 12px 16px;
          border-top: 1px solid #eef1f6;
          background: #fff;
        }
      `}</style>
    </div>
  );
}
