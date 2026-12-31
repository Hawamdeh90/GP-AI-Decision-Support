// src/pages/SupervisorTasksPage.tsx
import { useEffect, useMemo, useState } from "react";
import { api, SupervisorTaskDto } from "../api";

function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function normaliseStatus(raw: string | null | undefined) {
  const s = (raw || "").toLowerCase().trim();
  if (s === "completed" || s === "done") return "completed";
  if (s === "overdue") return "overdue";
  if (s === "not_started" || s === "todo" || s === "pending") return "not_started";
  // default
  return "in_progress";
}

function statusLabel(status: string) {
  if (status === "completed") return "Completed";
  if (status === "overdue") return "Overdue";
  if (status === "not_started") return "Not started";
  return "In progress";
}

function isAccuracyTask(task: SupervisorTaskDto) {
  // heuristic: title includes "accuracy" or target looks like a % target
  const title = (task.title || "").toLowerCase();
  return title.includes("accuracy") || title.includes("%");
}

export default function SupervisorTasksPage() {
  const [tasks, setTasks] = useState<SupervisorTaskDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI controls
  const [filterStatus, setFilterStatus] = useState<"all" | "in_progress" | "completed" | "overdue" | "not_started">("all");
  const [sortBy, setSortBy] = useState<"due" | "progress" | "newest">("due");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .getSupervisorTasks()
      .then((res: { success: boolean; tasks: SupervisorTaskDto[] }) => {
        if (res && res.success && Array.isArray(res.tasks)) {
          setTasks(res.tasks);
          setError(null);
        } else {
          setError("Unexpected response from /supervisor/tasks");
        }
      })
      .catch((err: any) => setError(err.message || "Failed to load supervisor tasks"))
      .finally(() => setLoading(false));
  }, []);

  // derived: with normalised status and simple “overdue” inference when due_date exists
  const enriched = useMemo(() => {
    const now = Date.now();
    return (tasks || []).map((t) => {
      const norm = normaliseStatus((t as any).status);
      const dueMs = t.due_date ? new Date(t.due_date).getTime() : null;

      let finalStatus = norm;
      if (finalStatus !== "completed" && dueMs !== null && !Number.isNaN(dueMs) && dueMs < now) {
        finalStatus = "overdue";
      }

      const studentEmail = t.student?.email || "";
      const assignedByEmail = t.assigned_by?.email || "";

      // progress calculations
      const current = Number(t.progress_current ?? 0);
      const target = Number(t.progress_target ?? 0);

      let pct = 0;
      if (target > 0) pct = (current / target) * 100;

      // for accuracy tasks: treat numbers as percentages; clamp to target max for bar width
      const accuracyMode = isAccuracyTask(t);

      const barMax = target > 0 ? target : 100;
      const barValue = clamp(current, 0, barMax);
      const barPct = barMax > 0 ? (barValue / barMax) * 100 : 0;

      return {
        ...t,
        __status: finalStatus,
        __studentEmail: studentEmail,
        __assignedByEmail: assignedByEmail,
        __progressCurrent: current,
        __progressTarget: target,
        __progressPct: clamp(pct, 0, 100),
        __accuracyMode: accuracyMode,
        __barPct: clamp(barPct, 0, 100),
        __dueMs: dueMs,
        __createdMs: t.created_at ? new Date(t.created_at).getTime() : null,
      };
    });
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((t) => {
      if (filterStatus !== "all" && (t as any).__status !== filterStatus) return false;

      if (q) {
        const hay = [
          (t.title || ""),
          (t.description || ""),
          (t as any).__studentEmail,
          (t as any).__assignedByEmail,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [enriched, filterStatus, query]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sortBy === "newest") {
      arr.sort((a: any, b: any) => (b.__createdMs || 0) - (a.__createdMs || 0));
    } else if (sortBy === "progress") {
      // highest completion first
      arr.sort((a: any, b: any) => (b.__progressPct || 0) - (a.__progressPct || 0));
    } else {
      // due date: soonest first; nulls last
      arr.sort((a: any, b: any) => {
        const ad = a.__dueMs;
        const bd = b.__dueMs;
        if (ad === null && bd === null) return 0;
        if (ad === null) return 1;
        if (bd === null) return -1;
        return ad - bd;
      });
    }
    return arr;
  }, [filtered, sortBy]);

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const t of sorted as any[]) {
      const key = t.__studentEmail || `Student #${t.student_id}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return Array.from(map.entries()).map(([studentKey, list]) => ({
      studentKey,
      list,
    }));
  }, [sorted]);

  const summary = useMemo(() => {
    const total = enriched.length;
    const inProgress = enriched.filter((t: any) => t.__status === "in_progress").length;
    const completed = enriched.filter((t: any) => t.__status === "completed").length;
    const overdue = enriched.filter((t: any) => t.__status === "overdue").length;
    const notStarted = enriched.filter((t: any) => t.__status === "not_started").length;
    return { total, inProgress, completed, overdue, notStarted };
  }, [enriched]);

  return (
    <div className="page">
      <div className="header">
        <h1 className="title">Assigned Training Tasks</h1>
        <p className="subtitle">
          Supervisor-set training tasks for students (e.g. “10 respiratory cases” or “3 red-flag scenarios”).
          This supports structured, measurable practice and formative feedback.
        </p>
      </div>

      {loading && <div className="notice">Loading tasks…</div>}

      {!loading && error && <div className="notice error">{error}</div>}

      {!loading && !error && tasks.length === 0 && (
        <div className="notice">
          No supervisor tasks have been created yet. When you add tasks on the backend, they will appear here.
        </div>
      )}

      {!loading && !error && tasks.length > 0 && (
        <>
          {/* Summary strip */}
          <div className="summary">
            <div className="summaryCard">
              <div className="kpiLabel">Total tasks</div>
              <div className="kpiValue">{summary.total}</div>
            </div>
            <div className="summaryCard">
              <div className="kpiLabel">In progress</div>
              <div className="kpiValue">{summary.inProgress}</div>
            </div>
            <div className="summaryCard">
              <div className="kpiLabel">Completed</div>
              <div className="kpiValue">{summary.completed}</div>
            </div>
            <div className="summaryCard">
              <div className="kpiLabel">Overdue</div>
              <div className="kpiValue">{summary.overdue}</div>
            </div>
          </div>

          {/* Controls */}
          <div className="controls">
            <div className="controlGroup">
              <label className="controlLabel">Status</label>
              <select
                className="select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
              >
                <option value="all">All</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="overdue">Overdue</option>
                <option value="not_started">Not started</option>
              </select>
            </div>

            <div className="controlGroup">
              <label className="controlLabel">Sort by</label>
              <select
                className="select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="due">Due date</option>
                <option value="progress">Progress</option>
                <option value="newest">Newest</option>
              </select>
            </div>

            <div className="controlGrow">
              <label className="controlLabel">Search</label>
              <input
                className="input"
                placeholder="Search by student email, title, or assigned by…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Grouped list */}
          <div className="groups">
            {grouped.map(({ studentKey, list }) => {
              const completedCount = list.filter((t: any) => t.__status === "completed").length;
              const inProgCount = list.filter((t: any) => t.__status === "in_progress").length;
              const overdueCount = list.filter((t: any) => t.__status === "overdue").length;

              return (
                <div className="groupCard" key={studentKey}>
                  <div className="groupHeader">
                    <div>
                      <div className="groupTitle">{studentKey}</div>
                      <div className="groupMeta">
                        Tasks: {list.length} · In progress: {inProgCount} · Completed: {completedCount}
                        {overdueCount > 0 ? ` · Overdue: ${overdueCount}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="taskGrid">
                    {list.map((task: any) => {
                      const s = task.__status as string;
                      const badgeClass =
                        s === "completed"
                          ? "badge badgeGreen"
                          : s === "overdue"
                          ? "badge badgeRed"
                          : s === "not_started"
                          ? "badge badgeGray"
                          : "badge badgeBlue";

                      const current = task.__progressCurrent as number;
                      const target = task.__progressTarget as number;

                      // For accuracy tasks: show as percentages
                      const progressText = task.__accuracyMode
                        ? `Progress: ${current.toFixed(1)}% / ${target.toFixed(0)}% target`
                        : `Progress: ${current}/${target}`;

                      return (
                        <div className="taskCard" key={task.id}>
                          <div className="taskTop">
                            <div className="taskTitle">{task.title}</div>
                            <span className={badgeClass}>{statusLabel(s)}</span>
                          </div>

                          {task.description && <div className="taskDesc">{task.description}</div>}

                          {/* Progress */}
                          <div className="progressRow">
                            <div className="progressText">{progressText}</div>
                            <div className="dueText">Due: {formatDate(task.due_date)}</div>
                          </div>

                          <div className="bar">
                            <div className="barFill" style={{ width: `${task.__barPct}%` }} />
                          </div>

                          <div className="taskMeta">
                            Created: {formatDate(task.created_at)} · Assigned by: {task.assigned_by?.email || "-"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="footnote">
            In your dissertation, you can describe this as a mechanism for structured experiential learning and
            curriculum alignment (measurable objectives, progression, and supervised feedback).
          </div>
        </>
      )}

      {/* Inline CSS (same-file as requested) */}
      <style>{`
        .page { padding: 24px; }
        .header { margin-bottom: 14px; }
        .title { font-size: 1.6rem; font-weight: 700; margin: 0 0 4px 0; }
        .subtitle { margin: 0; color: #4b5563; font-size: 0.95rem; max-width: 900px; }

        .notice {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          color: #374151;
          border-radius: 10px;
          padding: 12px 14px;
          font-size: 0.95rem;
        }
        .notice.error {
          background: #fef2f2;
          border-color: #fecaca;
          color: #b91c1c;
        }

        .summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin: 14px 0 14px 0;
        }
        .summaryCard {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 12px 14px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.06);
        }
        .kpiLabel { font-size: 0.75rem; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em; }
        .kpiValue { font-size: 1.35rem; font-weight: 700; margin-top: 3px; }

        .controls {
          display: grid;
          grid-template-columns: 180px 180px minmax(0, 1fr);
          gap: 12px;
          margin: 10px 0 16px 0;
          align-items: end;
        }
        .controlGroup { display: flex; flex-direction: column; gap: 6px; }
        .controlGrow { display: flex; flex-direction: column; gap: 6px; }
        .controlLabel { font-size: 0.78rem; color: #6b7280; font-weight: 600; }
        .select, .input {
          border: 1px solid #d1d5db;
          border-radius: 10px;
          padding: 10px 12px;
          font-size: 0.95rem;
          background: #fff;
          outline: none;
        }
        .select:focus, .input:focus { border-color: #60a5fa; box-shadow: 0 0 0 3px rgba(96,165,250,0.25); }

        .groups { display: flex; flex-direction: column; gap: 14px; }
        .groupCard {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.06);
          overflow: hidden;
        }
        .groupHeader {
          padding: 14px 16px;
          background: #f5f7fb;
          border-bottom: 1px solid #e5e7eb;
        }
        .groupTitle { font-weight: 700; font-size: 1.05rem; }
        .groupMeta { margin-top: 3px; font-size: 0.85rem; color: #6b7280; }

        .taskGrid {
          padding: 14px 16px;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .taskCard {
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 12px 14px;
          background: #ffffff;
        }

        .taskTop {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 6px;
        }
        .taskTitle { font-weight: 700; font-size: 0.98rem; }
        .taskDesc { font-size: 0.9rem; color: #374151; margin-bottom: 10px; }

        .badge {
          font-size: 0.75rem;
          padding: 5px 10px;
          border-radius: 999px;
          font-weight: 700;
          white-space: nowrap;
          border: 1px solid transparent;
        }
        .badgeBlue { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
        .badgeGreen { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
        .badgeRed { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
        .badgeGray { background: #f3f4f6; color: #374151; border-color: #e5e7eb; }

        .progressRow {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          align-items: center;
          margin-bottom: 8px;
        }
        .progressText { font-size: 0.85rem; color: #374151; font-weight: 600; }
        .dueText { font-size: 0.85rem; color: #6b7280; }

        .bar {
          width: 100%;
          height: 10px;
          background: #eef2ff;
          border-radius: 999px;
          overflow: hidden;
          border: 1px solid #e5e7eb;
        }
        .barFill {
          height: 100%;
          background: linear-gradient(90deg, #22c55e, #3b82f6);
          border-radius: 999px;
        }

        .taskMeta {
          margin-top: 10px;
          font-size: 0.78rem;
          color: #6b7280;
        }

        .footnote {
          margin-top: 14px;
          font-size: 0.85rem;
          color: #4b5563;
        }

        @media (max-width: 900px) {
          .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .controls { grid-template-columns: 1fr; }
          .taskGrid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
