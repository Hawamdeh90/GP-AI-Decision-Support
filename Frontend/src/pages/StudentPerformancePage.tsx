// src/pages/StudentPerformancePage.tsx
import { useEffect, useMemo, useState } from "react";
import { api, TrainingStats } from "../api";

function formatPercent(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "0%";
  return `${v.toFixed(1)}%`;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

export default function StudentPerformancePage() {
  const [stats, setStats] = useState<TrainingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getTrainingStats()
      .then((res) => {
        setStats(res);
        setError(null);
      })
      .catch((err: any) => {
        setError(err.message || "Failed to load your training statistics");
      })
      .finally(() => setLoading(false));
  }, []);

  const total = stats?.total_attempts || 0;
  const correct = stats?.correct_attempts || 0;
  const incorrect = stats?.incorrect_attempts || 0;

  // ✅ Use diagnosis_frequency (matches backend + TrainingStats)
  const diagnosisSummary = useMemo(
    () => stats?.diagnosis_frequency || [],
    [stats]
  );

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-xl font-semibold">My Training Performance</h1>
        <p className="text-sm text-gray-600">
          Personal view of your Training Mode activity. Use this to track your
          progress over time and reflect on where you need more practice.
        </p>
      </div>

      {loading && (
        <div className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded px-4 py-3">
          Loading your stats…
        </div>
      )}

      {!loading && error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-4 py-3">
          {error}
        </div>
      )}

      {!loading && !error && stats && (
        <>
          {/* Top summary cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <div className="text-xs text-gray-500">Total attempts</div>
              <div className="text-xl font-semibold mt-1">{total}</div>
            </div>

            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <div className="text-xs text-gray-500">Matching attempts</div>
              <div className="text-xl font-semibold mt-1">{correct}</div>
            </div>

            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <div className="text-xs text-gray-500">Agreement</div>
              <div className="text-xl font-semibold mt-1">
                {formatPercent(stats.accuracy)}
              </div>
            </div>

            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <div className="text-xs text-gray-500">Average confidence</div>
              <div className="text-xl font-semibold mt-1">
                {/* ✅ Use same helper to avoid type errors */}
                {formatPercent(stats.avg_confidence)}
              </div>
            </div>
          </div>

          {/* Breakdown + metadata */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <h2 className="text-sm font-semibold mb-2">
                Attempts breakdown
              </h2>
              <ul className="text-xs text-gray-700 space-y-1">
                <li>Total: {total}</li>
                <li>Matches: {correct}</li>
                <li>Differences: {incorrect}</li>
              </ul>
            </div>

            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <h2 className="text-sm font-semibold mb-2">Last activity</h2>
              <p className="text-xs text-gray-700">
                Last attempt: {formatDateTime(stats.last_attempt_at)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                Regular use of Training Mode helps you build clinical reasoning
                skills in a low-risk environment.
              </p>
            </div>
          </div>

          {/* Diagnosis distribution */}
          {diagnosisSummary.length > 0 && (
            <div className="border rounded-lg p-4 bg-white shadow-sm">
              <h2 className="text-sm font-semibold mb-2">
                Diagnoses you have practised
              </h2>
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr className="text-left text-[11px] font-semibold text-gray-600">
                    <th className="px-2 py-1">Diagnosis</th>
                    <th className="px-2 py-1 text-right">Attempts</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnosisSummary.map((row) => (
                    <tr
                      key={row.diagnosis}
                      className="border-t border-gray-100"
                    >
                      <td className="px-2 py-1">{row.diagnosis}</td>
                      <td className="px-2 py-1 text-right">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {!loading && !error && !stats && (
        <div className="text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded px-4 py-3">
          No training data available yet. Complete a few Training Mode cases to
          see your performance here.
        </div>
      )}
    </div>
  );
}
