// src/components/training/SymptomPatternAnalysisPanel.tsx
import {
  PatientData,
  PredictionResponse,
  DIAGNOSIS_SYMPTOMS,
  SymptomKey,
} from "../types/diagnosis";

interface Props {
  patient?: PatientData | null;
  prediction?: PredictionResponse | null;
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

function getActiveSymptoms(patient: PatientData | null): SymptomKey[] {
  if (!patient) return [];

  const keys = Object.keys(patient) as (keyof PatientData)[];

  return keys.filter((k) => {
    if (k === "age" || k === "sex" || k === "temperature") return false;
    const value = patient[k];
    return typeof value === "number" && value > 0;
  }) as SymptomKey[];
}

function buildDiagnosisPatternExplanation(
  diagnosis: string,
  patient: PatientData | null
) {
  const core = DIAGNOSIS_SYMPTOMS[diagnosis] || [];
  const active = new Set(getActiveSymptoms(patient));

  const presentCore = core.filter((s) => active.has(s));
  const missingCore = core.filter((s) => !active.has(s));
  const extraSymptoms = [...active].filter((s) => !core.includes(s));

  return { presentCore, missingCore, extraSymptoms };
}

const prettyLabel: Record<SymptomKey, string> = {
  cough: "Cough",
  fever: "Fever",
  fatigue: "Fatigue",
  shortness_of_breath: "Shortness of breath",
  chest_pain: "Chest pain",
  headache: "Headache",
  nausea: "Nausea",
  vomiting: "Vomiting",
  diarrhea: "Diarrhoea",
  abdominal_pain: "Abdominal pain",
  frequent_urination: "Frequent urination",
  painful_urination: "Painful urination",
  high_blood_pressure: "High blood pressure",
  blurred_vision: "Blurred vision",
  wheezing: "Wheezing",
  runny_nose: "Runny nose",
  sore_throat: "Sore throat",
  muscle_aches: "Muscle aches",
};

function formatSymptoms(list: SymptomKey[]): string {
  if (!Array.isArray(list) || list.length === 0) return "None";
  return list.map((s) => prettyLabel[s] || String(s)).join(", ");
}

export default function SymptomPatternAnalysisPanel({
  patient,
  prediction,
}: Props) {
  if (!patient || !prediction) {
    return (
      <div className="spa-empty">
        Run a case to view symptom pattern analysis.
        <style>{`
          .spa-empty{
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

  const aiDiagnosis = prediction.ai_diagnosis || "—";
  const studentDiagnosis = prediction.student_diagnosis || "—";

  const aiConfidence = normalisePercent(prediction.ai_confidence);
  const studentConfidence = normalisePercent(prediction.student_confidence);

  const aiExplain = buildDiagnosisPatternExplanation(aiDiagnosis, patient);
  const studentExplain = buildDiagnosisPatternExplanation(studentDiagnosis, patient);

  const sameDiagnosis =
    typeof prediction.correct === "boolean"
      ? prediction.correct
      : aiDiagnosis.trim().toLowerCase() ===
        studentDiagnosis.trim().toLowerCase();

  return (
    <div className="spa-wrap">
      <div className="spa-header">
        <h2 className="spa-title">Pattern analysis</h2>
        <span className="spa-pill">Learning support</span>
      </div>

      <div className="spa-miniGrid">
        <div className="spa-miniCard">
          <div className="spa-miniLabel">Your diagnosis</div>
          <div className="spa-miniValue">{studentDiagnosis}</div>
          <div className="spa-miniSub">Confidence: {fmtPct(studentConfidence)}</div>
        </div>

        <div className="spa-miniCard">
          <div className="spa-miniLabel">AI diagnosis</div>
          <div className="spa-miniValue">{aiDiagnosis}</div>
          <div className="spa-miniSub">Confidence: {fmtPct(aiConfidence)}</div>
        </div>
      </div>

      <div className={sameDiagnosis ? "spa-status spa-statusMatch" : "spa-status spa-statusMismatch"}>
        <span className="spa-statusIcon">{sameDiagnosis ? "✓" : "!"}</span>
        <span>
          {sameDiagnosis
            ? "Your diagnosis matches the AI suggestion for this case."
            : "Your diagnosis differs from the AI suggestion for this case."}
        </span>
      </div>

      <div className="spa-analysisGrid">
        <div className="spa-analysisCard">
          <div className="spa-sectionTitle">
            Why the AI favoured {aiDiagnosis}
          </div>
          <ul className="spa-list">
            <li>
              <strong>Core symptoms present:</strong>{" "}
              {formatSymptoms(aiExplain.presentCore)}
            </li>
            <li>
              <strong>Expected symptoms not observed:</strong>{" "}
              {formatSymptoms(aiExplain.missingCore)}
            </li>
            <li>
              <strong>Other selected symptoms:</strong>{" "}
              {formatSymptoms(aiExplain.extraSymptoms)}
            </li>
          </ul>
        </div>

        <div className="spa-analysisCard">
          <div className="spa-sectionTitle">
            How your diagnosis compares
          </div>
          <ul className="spa-list">
            <li>
              <strong>Core symptoms supporting your choice:</strong>{" "}
              {formatSymptoms(studentExplain.presentCore)}
            </li>
            <li>
              <strong>Expected symptoms not observed:</strong>{" "}
              {formatSymptoms(studentExplain.missingCore)}
            </li>
            <li>
              <strong>Other selected symptoms:</strong>{" "}
              {formatSymptoms(studentExplain.extraSymptoms)}
            </li>
          </ul>
        </div>
      </div>

      <div className="spa-tip">
        Compare the selected symptoms with the typical pattern for each
        diagnosis. The closer the match, the stronger the justification for the
        diagnosis and the more defensible a higher confidence rating becomes.
      </div>

      <style>{`
        .spa-wrap{
          display: flex;
          flex-direction: column;
          gap: 10px;
          color: #0f172a;
        }

        .spa-header{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .spa-title{
          margin: 0;
          font-size: 18px;
          line-height: 1.2;
          font-weight: 800;
          color: #0f172a;
        }

        .spa-pill{
          display: inline-flex;
          align-items: center;
          padding: 5px 10px;
          border-radius: 999px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #475569;
          font-size: 12px;
          font-weight: 800;
        }

        .spa-miniGrid{
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .spa-miniCard{
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          border-radius: 12px;
          padding: 11px;
        }

        .spa-miniLabel{
          font-size: 12px;
          font-weight: 700;
          color: #64748b;
          margin-bottom: 6px;
        }

        .spa-miniValue{
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
        }

        .spa-miniSub{
          margin-top: 4px;
          font-size: 12px;
          color: #475569;
        }

        .spa-status{
          display: flex;
          align-items: center;
          gap: 8px;
          border-radius: 12px;
          padding: 10px 12px;
          font-size: 12.8px;
          font-weight: 700;
          border: 1px solid transparent;
        }

        .spa-statusMatch{
          background: #ecfdf5;
          color: #166534;
          border-color: #a7f3d0;
        }

        .spa-statusMismatch{
          background: #fff7ed;
          color: #9a3412;
          border-color: #fdba74;
        }

        .spa-statusIcon{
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

        .spa-analysisGrid{
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .spa-analysisCard{
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: #ffffff;
          padding: 11px;
        }

        .spa-sectionTitle{
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 8px;
        }

        .spa-list{
          margin: 0;
          padding-left: 18px;
          font-size: 12.8px;
          line-height: 1.55;
          color: #334155;
        }

        .spa-tip{
          border-radius: 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          padding: 10px 12px;
          font-size: 12.5px;
          line-height: 1.5;
          color: #475569;
        }

        @media (max-width: 700px){
          .spa-miniGrid,
          .spa-analysisGrid{
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}