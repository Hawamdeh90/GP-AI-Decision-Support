// src/components/training/ResultsComparison.tsx
import { PredictionResponse } from "../types/diagnosis";

interface Props {
  result?: PredictionResponse | null;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function normalisePercent(value: unknown): number {
  const n = toNumber(value, 0);
  if (n <= 1) return Math.max(0, Math.min(n * 100, 100));
  return Math.max(0, Math.min(n, 100));
}

function fmtPct(value: unknown): string {
  return `${normalisePercent(value).toFixed(1)}%`;
}

function buildConfidenceInterpretation(studentConfidence:number, aiConfidence:number, _match:boolean) {
  return `Your self-reported confidence is ${studentConfidence.toFixed(1)}%; the heuristic's normalised score is ${aiConfidence.toFixed(1)}%. These are different constructs and cannot establish overconfidence or diagnostic correctness.`;
}

export default function ResultsComparison({ result }: Props) {
  if (!result) {
    return (
      <div className="rc-empty">
        Run a case to compare your diagnosis with the AI model.
        <style>{`
          .rc-empty{
            border-radius: 12px;
            border: 1px dashed #cbd5e1;
            padding: 12px;
            font-size: 13px;
            color: #475569;
            background: #f8fafc;
          }
        `}</style>
      </div>
    );
  }

  const aiDiagnosis = result.ai_diagnosis || "—";
  const studentDiagnosis = result.student_diagnosis || "—";

  const aiConfidence = normalisePercent(result.ai_confidence);
  const studentConfidence = normalisePercent(result.student_confidence);

  const probabilities: Record<string, number> =
    result.probabilities &&
    typeof result.probabilities === "object" &&
    !Array.isArray(result.probabilities)
      ? Object.fromEntries(
          Object.entries(result.probabilities).map(([k, v]) => [
            k,
            normalisePercent(v),
          ])
        )
      : {};

  const match =
    typeof result.correct === "boolean"
      ? result.correct
      : aiDiagnosis.trim().toLowerCase() ===
        studentDiagnosis.trim().toLowerCase();

  const sortedProbs = Object.entries(probabilities).sort((a, b) => b[1] - a[1] || (a[0] === aiDiagnosis ? -1 : b[0] === aiDiagnosis ? 1 : a[0].localeCompare(b[0])));
  const top = sortedProbs.slice(0, 3);

  const leadDiagnosis = top[0]?.[0] ?? aiDiagnosis;
  const leadProbability = top[0]?.[1] ?? aiConfidence;

  const confidenceInterpretation = buildConfidenceInterpretation(
    studentConfidence,
    aiConfidence,
    match
  );

  return (
    <div className="rc-wrap">
      <div className="rc-header">
        <h2 className="rc-title">Comparison</h2>
        <span className={match ? "rc-badge rc-badgeMatch" : "rc-badge rc-badgeMismatch"}>
          {match ? "Agreement" : "Difference"}
        </span>
      </div>

      <div className="rc-summaryGrid">
        <div className="rc-metricCard">
          <div className="rc-label">Your diagnosis</div>
          <div className="rc-value">{studentDiagnosis}</div>
          <div className="rc-sub">Confidence: {fmtPct(studentConfidence)}</div>
        </div>

        <div className="rc-metricCard">
          <div className="rc-label">Heuristic label</div>
          <div className="rc-value">{aiDiagnosis}</div>
          <div className="rc-sub">Score: {fmtPct(aiConfidence)}</div>
        </div>
      </div>

      <div className={match ? "rc-status rc-statusMatch" : "rc-status rc-statusMismatch"}>
        <span className="rc-statusIcon">{match ? "✓" : "!"}</span>
        <span>
          {match
            ? "Your diagnosis matches the AI suggestion for this case."
            : "Your diagnosis differs from the AI suggestion for this case."}
        </span>
      </div>

      <div className="rc-note">
        {confidenceInterpretation}
      </div>

      <div className="rc-section">
        <div className="rc-sectionTitle">Top heuristic scores</div>

        {top.length === 0 ? (
          <div className="rc-muted">
            Score distribution was not available for this attempt.
          </div>
        ) : (
          <>
            <div className="rc-probList">
              {top.map(([diagnosis, probability], index) => (
                <div key={diagnosis} className="rc-probRow">
                  <div className="rc-probLeft">
                    <span className="rc-rank">{index + 1}</span>
                    <span className="rc-probDiagnosis">{diagnosis}</span>
                  </div>
                  <div className="rc-probRight">{probability.toFixed(1)}%</div>
                </div>
              ))}
            </div>

            <div className="rc-note rc-noteSoft">
              The AI ranked <strong>{leadDiagnosis}</strong> highest with an
              normalised heuristic score of <strong>{leadProbability.toFixed(1)}%</strong>.
            </div>
          </>
        )}
      </div>

      <style>{`
        .rc-wrap{
          display: flex;
          flex-direction: column;
          gap: 10px;
          color: #0f172a;
        }

        .rc-header{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .rc-title{
          margin: 0;
          font-size: 18px;
          line-height: 1.2;
          font-weight: 800;
          color: #0f172a;
        }

        .rc-badge{
          display: inline-flex;
          align-items: center;
          padding: 5px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 800;
          border: 1px solid transparent;
        }

        .rc-badgeMatch{
          background: #ecfdf5;
          color: #166534;
          border-color: #a7f3d0;
        }

        .rc-badgeMismatch{
          background: #fff7ed;
          color: #9a3412;
          border-color: #fdba74;
        }

        .rc-summaryGrid{
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .rc-metricCard{
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          border-radius: 12px;
          padding: 11px;
        }

        .rc-label{
          font-size: 12px;
          font-weight: 700;
          color: #64748b;
          margin-bottom: 6px;
        }

        .rc-value{
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.3;
        }

        .rc-sub{
          margin-top: 4px;
          font-size: 12px;
          color: #475569;
        }

        .rc-status{
          display: flex;
          align-items: center;
          gap: 8px;
          border-radius: 12px;
          padding: 10px 12px;
          font-size: 12.8px;
          font-weight: 700;
          border: 1px solid transparent;
        }

        .rc-statusMatch{
          background: #ecfdf5;
          color: #166534;
          border-color: #a7f3d0;
        }

        .rc-statusMismatch{
          background: #fff7ed;
          color: #9a3412;
          border-color: #fdba74;
        }

        .rc-statusIcon{
          width: 22px;
          height: 22px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          background: rgba(255,255,255,0.7);
          flex: 0 0 auto;
        }

        .rc-section{
          border-top: 1px solid #eef2f7;
          padding-top: 10px;
        }

        .rc-sectionTitle{
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 9px;
        }

        .rc-probList{
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .rc-probRow{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 9px 11px;
          background: #ffffff;
        }

        .rc-probLeft{
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        .rc-rank{
          width: 22px;
          height: 22px;
          border-radius: 999px;
          background: #dbeafe;
          color: #1d4ed8;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 800;
          flex: 0 0 auto;
        }

        .rc-probDiagnosis{
          font-size: 12.8px;
          font-weight: 700;
          color: #0f172a;
          word-break: break-word;
        }

        .rc-probRight{
          font-size: 12.8px;
          font-weight: 800;
          color: #0f172a;
          white-space: nowrap;
        }

        .rc-note{
          font-size: 12.5px;
          line-height: 1.5;
          color: #475569;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 10px 12px;
        }

        .rc-noteSoft{
          margin-top: 10px;
        }

        .rc-muted{
          font-size: 12.5px;
          color: #64748b;
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 12px;
          padding: 10px 12px;
        }

        @media (max-width: 640px){
          .rc-summaryGrid{
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}