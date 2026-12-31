// src/pages/SupervisorLeaderboardPage.tsx
import { useEffect, useState } from "react";
import { api, SupervisorLeaderboardEntry } from "../api";

export default function SupervisorLeaderboardPage() {
  const [rows, setRows] = useState<SupervisorLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getSupervisorLeaderboard();
        if (res && Array.isArray(res.leaderboard)) {
          setRows(res.leaderboard);
        } else {
          setError("Unexpected response from /supervisor/leaderboard");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load leaderboard");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const renderBar = (value: number) => {
    const width = Math.max(0, Math.min(100, value));
    return (
      <div className="lb-bar">
        <div className="lb-bar-fill" style={{ width: `${width}%` }} />
      </div>
    );
  };

  const renderRank = (index: number) => {
    const rank = index + 1;
    if (rank === 1) return <span className="lb-rank-medal">🥇</span>;
    if (rank === 2) return <span className="lb-rank-medal">🥈</span>;
    if (rank === 3) return <span className="lb-rank-medal">🥉</span>;
    return <span>{rank}</span>;
  };

  return (
    <div className="page">
      <h1 className="page-title">Student Leaderboard</h1>
      <p className="page-intro">
        Ranked view of students based on AI agreement and activity in{" "}
        <strong>Training Mode</strong>.
      </p>

      {loading && <p>Loading leaderboard…</p>}
      {error && <p className="error">{error}</p>}

      {!loading && !error && rows.length === 0 && (
        <p>
          No student attempts yet. Once students start using Training Mode, they
          will appear here.
        </p>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="card">
          <table className="lb-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student Email</th>
                <th>Attempts</th>
                <th>Matches</th>
                <th>Agreement</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry, index) => (
                <tr key={entry.student.id}>
                  <td className="lb-rank">{renderRank(index)}</td>
                  <td>
                    <a
                      href={`mailto:${entry.student.email}`}
                      className="lb-email"
                    >
                      {entry.student.email}
                    </a>
                  </td>
                  <td>{entry.total_attempts}</td>
                  <td>{entry.correct_attempts}</td>
                  <td className="lb-acc-cell">
                    <span className="lb-acc-number">
                      {entry.accuracy.toFixed(0)}%
                    </span>
                    {renderBar(entry.accuracy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="lb-note">
            Note: this leaderboard can be used in your dissertation as evidence
            of how the dashboard supports formative assessment, motivation, and
            benchmarking between students.
          </p>
      </div>
      )}

      {/* -------- INLINE CSS -------- */}
      <style>{`
        .page { padding: 24px; }
        .page-title { font-size: 1.6rem; font-weight: 700; margin-bottom: 4px; }
        .page-intro { margin-bottom: 16px; color: #444; }

        .card {
          background: #ffffff;
          border-radius: 8px;
          padding: 16px 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }

        .lb-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.95rem;
        }
        .lb-table th,
        .lb-table td {
          padding: 8px 10px;
          text-align: left;
          border-bottom: 1px solid #e0e0e0;
        }
        .lb-table th {
          background: #f5f7fb;
          font-weight: 600;
        }

        .lb-email {
          color: #1e6fd9;
          text-decoration: none;
        }
        .lb-email:hover {
          text-decoration: underline;
        }

        .lb-rank {
          width: 60px;
        }
        .lb-rank-medal {
          font-size: 1.1rem;
        }

        .lb-acc-cell { min-width: 150px; }
        .lb-acc-number {
          display: inline-block;
          width: 40px;
          font-weight: 600;
          color: #11823b;
          margin-right: 8px;
        }

        .lb-bar {
          display: inline-block;
          vertical-align: middle;
          width: 90px;
          height: 8px;
          background: #e3f2e8;
          border-radius: 4px;
          overflow: hidden;
        }
        .lb-bar-fill {
          height: 100%;
          background: #1fa64a;
          border-radius: 4px;
        }

        .lb-note {
          margin-top: 12px;
          font-size: 0.85rem;
          color: #555;
        }
      `}</style>
    </div>
  );
}
