// src/components/training/ExplanationPanel.tsx
import {
  Explanation,
  PatientData,
  PredictionResponse,
} from "../types/diagnosis";

interface Props {
  explanation?: string | Explanation | null;
  patient?: PatientData | null;
  prediction?: PredictionResponse | null;
}

type FactorItem = {
  label: string;
  importance: number;
};

type AlternativeItem = {
  name: string;
  probability?: number;
};

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function normaliseImportance(value: unknown): number {
  const n = toNumber(value, 0);
  if (n <= 1) return Math.max(0, Math.min(n * 100, 100));
  return Math.max(0, Math.min(n, 100));
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v)).filter(Boolean);
}

function prettifyLabel(text: string): string {
  return text.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
}

function extractExplanationSource(
  explanation?: string | Explanation | null,
  prediction?: PredictionResponse | null
): Explanation | { explanation_text: string } | null {
  if (typeof explanation === "string" && explanation.trim()) {
    return { explanation_text: explanation };
  }

  if (explanation && typeof explanation === "object") {
    return explanation;
  }

  if (!prediction) return null;

  if (typeof prediction.explanation === "string" && prediction.explanation.trim()) {
    return { explanation_text: prediction.explanation };
  }

  if (prediction.explanation && typeof prediction.explanation === "object") {
    return prediction.explanation;
  }

  return null;
}

function extractFeatureList(exp: any): FactorItem[] {
  if (!exp) return [];

  if (Array.isArray(exp.key_features) && exp.key_features.length > 0) {
    return exp.key_features.map((f: any) => ({
      label: String(f?.name ?? f?.label ?? f?.feature ?? "Feature"),
      importance: normaliseImportance(f?.importance),
    }));
  }

  if (Array.isArray(exp.most_influential_factors) && exp.most_influential_factors.length > 0) {
    const first = exp.most_influential_factors[0];

    if (typeof first === "string") {
      return exp.most_influential_factors.map((label: string) => ({
        label: String(label),
        importance: 0,
      }));
    }

    return exp.most_influential_factors.map((f: any) => ({
      label: String(f?.label ?? f?.feature ?? f?.name ?? "Feature"),
      importance: normaliseImportance(f?.importance),
    }));
  }

  return [];
}

function extractAlternatives(
  exp: any,
  prediction?: PredictionResponse | null
): AlternativeItem[] {
  if (exp?.alternative_diagnoses && Array.isArray(exp.alternative_diagnoses)) {
    return exp.alternative_diagnoses.map((item: any) => ({
      name: String(item?.name ?? item?.diagnosis ?? item ?? "Alternative"),
      probability:
        item?.probability != null
          ? toNumber(item.probability)
          : item?.confidence != null
          ? toNumber(item.confidence)
          : undefined,
    }));
  }

  if (!prediction?.probabilities) return [];

  const aiDiagnosis = prediction.ai_diagnosis.trim().toLowerCase();

  return Object.entries(prediction.probabilities)
    .map(([name, probability]) => ({
      name,
      probability: normaliseImportance(probability),
    }))
    .filter((item) => item.name.trim().toLowerCase() !== aiDiagnosis)
    .sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0))
    .slice(0, 3);
}

function buildFallbackSummary(
  exp: any,
  patient?: PatientData | null,
  prediction?: PredictionResponse | null
): string {
  const explicit =
    exp?.explanation_text ||
    exp?.explanation ||
    exp?.summary ||
    exp?.reasoning ||
    null;

  if (typeof explicit === "string" && explicit.trim()) {
    return explicit.trim();
  }

  const aiDiagnosis = prediction?.ai_diagnosis || "the suggested diagnosis";
  const aiConfidence =
    prediction?.ai_confidence != null
      ? `${Math.round(normaliseImportance(prediction.ai_confidence))}%`
      : null;

  const keySymptoms = toStringArray(
    exp?.key_symptoms_present ?? exp?.matched_symptoms ?? []
  );

  if (keySymptoms.length > 0 && aiConfidence) {
    return `The AI ranked ${aiDiagnosis} highest with an estimated confidence of ${aiConfidence}. This decision was mainly supported by the symptom pattern entered for the case, especially ${keySymptoms
      .slice(0, 3)
      .map(prettifyLabel)
      .join(", ")}${keySymptoms.length > 3 ? ", and related findings" : ""}.`;
  }

  const contextParts = [
    patient?.age != null ? `age ${patient.age}` : null,
    patient?.sex ? `sex ${patient.sex}` : null,
    patient?.temperature != null ? `temperature ${patient.temperature}°C` : null,
  ].filter(Boolean);

  if (contextParts.length > 0 && aiConfidence) {
    return `The AI ranked ${aiDiagnosis} highest with an estimated confidence of ${aiConfidence}, based on the overall case profile including ${contextParts.join(
      ", "
    )}.`;
  }

  return `The AI has provided an educational explanation for why ${aiDiagnosis} was ranked highest for this synthetic case.`;
}

function buildDefaultLearningPoints(
  prediction?: PredictionResponse | null
): string[] {
  if (!prediction) return [];

  const sameDiagnosis =
    typeof prediction.correct === "boolean"
      ? prediction.correct
      : prediction.ai_diagnosis.trim().toLowerCase() ===
        prediction.student_diagnosis.trim().toLowerCase();

  if (sameDiagnosis) {
    return [
      "Your diagnosis matches the AI suggestion. Review which symptoms most strongly supported that decision.",
      "A diagnostic match does not automatically justify very high confidence. Confidence should still reflect the strength of the evidence.",
      "Compare the leading diagnosis with the alternatives to understand why the other options were ranked lower.",
    ];
  }

  return [
    "Compare your diagnosis with the AI suggestion and identify which symptoms support each option.",
    "Focus on the findings that shifted the ranking toward the top AI diagnosis.",
    "Use the alternative diagnoses to understand how similar symptom patterns can still lead to different conclusions.",
  ];
}

export default function ExplanationPanel({
  explanation,
  patient,
  prediction,
}: Props) {
  const exp = extractExplanationSource(explanation, prediction);

  if (!exp && !prediction) {
    return (
      <div className="ep-empty">
        Run a case to see the AI reasoning here.
        <style>{`
          .ep-empty{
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

  const keySymptoms = toStringArray(
    (exp as any)?.key_symptoms_present ?? (exp as any)?.matched_symptoms ?? []
  );

  const learningPointsRaw = toStringArray(
    (exp as any)?.learning_points ?? (exp as any)?.teaching_points ?? []
  );

  const learningPoints =
    learningPointsRaw.length > 0
      ? learningPointsRaw
      : buildDefaultLearningPoints(prediction);

  const featureList = extractFeatureList(exp);
  const alternatives = extractAlternatives(exp, prediction);
  const mainText = buildFallbackSummary(exp, patient, prediction);
  const aboutText =
    typeof (exp as any)?.about === "string" ? (exp as any).about : null;

  return (
    <div className="ep-wrap">
      <div className="ep-header">
        <h2 className="ep-title">AI reasoning</h2>
        <span className="ep-pill">Educational support</span>
      </div>

      <div className="ep-primary">
        <div className="ep-sectionTitle">Reasoning summary</div>
        <p className="ep-text">{mainText}</p>
      </div>

      {aboutText && (
        <div className="ep-card">
          <div className="ep-sectionTitle">About this diagnosis</div>
          <p className="ep-text">{aboutText}</p>
        </div>
      )}

      {keySymptoms.length > 0 && (
        <div className="ep-card">
          <div className="ep-sectionTitle">Key symptom matches</div>
          <div className="ep-chipWrap">
            {keySymptoms.map((sym, idx) => (
              <span key={`${sym}-${idx}`} className="ep-chip">
                {prettifyLabel(sym)}
              </span>
            ))}
          </div>
        </div>
      )}

      {featureList.length > 0 && (
        <div className="ep-card">
          <div className="ep-sectionTitle">Influential factors</div>
          <div className="ep-factorList">
            {featureList.map((f, idx) => (
              <div key={`${f.label}-${idx}`} className="ep-factorRow">
                <div className="ep-factorTop">
                  <span className="ep-factorLabel">{prettifyLabel(f.label)}</span>
                  {f.importance > 0 && (
                    <span className="ep-factorValue">
                      {Math.round(f.importance)}%
                    </span>
                  )}
                </div>

                {f.importance > 0 && (
                  <div className="ep-factorBarTrack">
                    <div
                      className="ep-factorBarFill"
                      style={{ width: `${Math.max(6, f.importance)}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {alternatives.length > 0 && (
        <div className="ep-card">
          <div className="ep-sectionTitle">Alternative diagnoses</div>
          <div className="ep-altList">
            {alternatives.map((alt, idx) => (
              <div key={`${alt.name}-${idx}`} className="ep-altRow">
                <span className="ep-altName">{prettifyLabel(alt.name)}</span>
                {alt.probability != null && (
                  <span className="ep-altProb">
                    {Math.round(alt.probability)}%
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {learningPoints.length > 0 && (
        <div className="ep-card ep-secondary">
          <div className="ep-sectionTitle">Learning points</div>
          <ul className="ep-list">
            {learningPoints.map((lp, idx) => (
              <li key={idx}>{lp}</li>
            ))}
          </ul>
        </div>
      )}

      <style>{`
        .ep-wrap{
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #0f172a;
        }

        .ep-header{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .ep-title{
          margin: 0;
          font-size: 18px;
          line-height: 1.2;
          font-weight: 800;
          color: #0f172a;
        }

        .ep-pill{
          display: inline-flex;
          align-items: center;
          padding: 5px 10px;
          border-radius: 999px;
          background: #eff6ff;
          border: 1px solid #dbeafe;
          color: #1d4ed8;
          font-size: 12px;
          font-weight: 800;
        }

        .ep-primary,
        .ep-card{
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: #ffffff;
          padding: 10px 11px;
        }

        .ep-primary{
          background: #f8fafc;
        }

        .ep-secondary{
          background: #fcfcfd;
        }

        .ep-sectionTitle{
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 7px;
        }

        .ep-text{
          margin: 0;
          font-size: 12.8px;
          line-height: 1.55;
          color: #334155;
        }

        .ep-chipWrap{
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .ep-chip{
          display: inline-flex;
          align-items: center;
          padding: 5px 9px;
          border-radius: 999px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #334155;
          font-size: 11.8px;
          font-weight: 700;
        }

        .ep-factorList,
        .ep-altList{
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .ep-factorRow{
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .ep-factorTop,
        .ep-altRow{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .ep-factorLabel,
        .ep-altName{
          font-size: 12.4px;
          font-weight: 700;
          color: #334155;
        }

        .ep-factorValue,
        .ep-altProb{
          font-size: 12px;
          font-weight: 800;
          color: #0f172a;
          white-space: nowrap;
        }

        .ep-factorBarTrack{
          width: 100%;
          height: 6px;
          border-radius: 999px;
          background: #e2e8f0;
          overflow: hidden;
        }

        .ep-factorBarFill{
          height: 100%;
          border-radius: 999px;
          background: #2563eb;
        }

        .ep-list{
          margin: 0;
          padding-left: 18px;
          font-size: 12.8px;
          line-height: 1.5;
          color: #334155;
        }
      `}</style>
    </div>
  );
}