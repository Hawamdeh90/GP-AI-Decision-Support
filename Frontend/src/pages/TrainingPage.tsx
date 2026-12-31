// src/pages/TrainingPage.tsx
import { useState } from "react";
import PatientInfoForm from "../components/training/PatientInfoForm";
import DiagnosisForm from "../components/training/DiagnosisForm";
import ResultsComparison from "../components/training/ResultsComparison";
import ExplanationPanel from "../components/training/ExplanationPanel";
import SymptomPatternAnalysisPanel from "../components/training/SymptomPatternAnalysisPanel";
import ErrorBoundary from "../components/ErrorBoundary";
import { PatientData, PredictionResponse } from "../components/types/diagnosis";

type TrainingTab = "results" | "explanation" | "analysis";

export default function TrainingPage() {
  const [patient, setPatient] = useState<PatientData>({
    age: 30,
    sex: "M",
    temperature: 37.0,
    cough: 0,
    fever: 0,
    fatigue: 0,
    shortness_of_breath: 0,
    chest_pain: 0,
    headache: 0,
    nausea: 0,
    vomiting: 0,
    diarrhea: 0,
    abdominal_pain: 0,
    frequent_urination: 0,
    painful_urination: 0,
    high_blood_pressure: 0,
    blurred_vision: 0,
    wheezing: 0,
    runny_nose: 0,
    sore_throat: 0,
    muscle_aches: 0,
  });

  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [activeTab, setActiveTab] = useState<TrainingTab>("results");

  const agreement = (() => {
    if (!result) {
      return {
        state: "idle" as const,
        title:
          "Run a case to review the AI comparison, reasoning, and pattern analysis.",
      };
    }

    const sameDiagnosis =
      typeof result.correct === "boolean"
        ? result.correct
        : result.ai_diagnosis.trim().toLowerCase() ===
          result.student_diagnosis.trim().toLowerCase();

    if (sameDiagnosis) {
      return {
        state: "agree" as const,
        title: "Your diagnosis matches the AI suggestion for this case.",
      };
    }

    return {
      state: "disagree" as const,
      title: "Your diagnosis differs from the AI suggestion for this case.",
    };
  })();

  const handleResult = (prediction: PredictionResponse | null) => {
    setResult(prediction);
    setActiveTab("results");
  };

  return (
    <div className="tp-page">
      <div className="tp-wrap">
        <div className="tp-leftCard">
          <div className="tp-titleRow">
            <h2 className="tp-title">Training Mode</h2>
            <p className="tp-subtitle">
              Enter a synthetic patient case, record your diagnosis and
              confidence, then compare it with the AI model.
              <span className="tp-learn">Learn more</span>
            </p>
          </div>

          <div className="tp-stepHeader">
            <span className="tp-stepNum">1</span>
            <div className="tp-stepText">
              <div className="tp-stepTitle">Patient context</div>
              <div className="tp-stepHint">
                Enter demographics and vitals (educational, synthetic case).
              </div>
            </div>
          </div>

          <div className="tp-stepBody">
            <PatientInfoForm patient={patient} onChange={setPatient} />
          </div>

          <div className="tp-stepHeader tp-stepHeaderTight">
            <span className="tp-stepNum tp-stepNumMuted">2</span>
            <div className="tp-stepText">
              <div className="tp-stepTitle">Select symptoms</div>
              <div className="tp-stepHint">
                Choose symptoms you believe are relevant to the case.
              </div>
            </div>
          </div>

          <div className="tp-stepHeader tp-stepHeaderTight">
            <span className="tp-stepNum tp-stepNumMuted">3</span>
            <div className="tp-stepText">
              <div className="tp-stepTitle">Select diagnosis</div>
              <div className="tp-stepHint">
                Record your decision before viewing AI feedback.
              </div>
            </div>
          </div>

          <div className="tp-stepHeader tp-stepHeaderTight">
            <span className="tp-stepNum tp-stepNumMuted">4</span>
            <div className="tp-stepText">
              <div className="tp-stepTitle">Rate your confidence</div>
              <div className="tp-stepHint">
                Confidence reflects evidence strength, not certainty.
              </div>
            </div>
          </div>

          <div className="tp-warning">
            <span className="tp-warningIcon">⚠</span>
            <div className="tp-warningText">
              Educational use only — this system does <strong>not</strong>{" "}
              provide clinical diagnoses.
            </div>
          </div>

          <div className="tp-stepBody">
            <DiagnosisForm patient={patient} onResult={handleResult} />
          </div>
        </div>

        <div className="tp-rightCol">
          <div
            className={
              agreement.state === "agree"
                ? "tp-banner tp-bannerAgree"
                : agreement.state === "disagree"
                ? "tp-banner tp-bannerDisagree"
                : "tp-banner tp-bannerNeutral"
            }
          >
            <div className="tp-bannerIcon">
              {agreement.state === "agree"
                ? "✓"
                : agreement.state === "disagree"
                ? "!"
                : "ℹ"}
            </div>
            <div className="tp-bannerText">{agreement.title}</div>
          </div>

          <div className="tp-card">
            <div className="tp-cardHead">Student decision</div>
            <div className="tp-cardIntro">
              This feedback is designed to support diagnostic reasoning in a
              training context.
            </div>

            <div className="tp-tabBar">
              <button
                type="button"
                className={
                  activeTab === "results"
                    ? "tp-tabBtn tp-tabBtnActive"
                    : "tp-tabBtn"
                }
                onClick={() => setActiveTab("results")}
              >
                Comparison
              </button>

              <button
                type="button"
                className={
                  activeTab === "explanation"
                    ? "tp-tabBtn tp-tabBtnActive"
                    : "tp-tabBtn"
                }
                onClick={() => setActiveTab("explanation")}
                disabled={!result}
              >
                AI Reasoning
              </button>

              <button
                type="button"
                className={
                  activeTab === "analysis"
                    ? "tp-tabBtn tp-tabBtnActive"
                    : "tp-tabBtn"
                }
                onClick={() => setActiveTab("analysis")}
                disabled={!result}
              >
                Pattern Analysis
              </button>
            </div>

            <div className="tp-cardBody">
              <ErrorBoundary>
                {!result ? (
                  <div className="tp-emptyBox">
                    Run a case to view the AI comparison, explanation, and
                    symptom pattern analysis.
                  </div>
                ) : (
                  <>
                    {activeTab === "results" && (
                      <ResultsComparison result={result} />
                    )}

                    {activeTab === "explanation" && (
                      <ExplanationPanel
                        explanation={result.explanation}
                        patient={patient}
                        prediction={result}
                      />
                    )}

                    {activeTab === "analysis" && (
                      <SymptomPatternAnalysisPanel
                        patient={patient}
                        prediction={result}
                      />
                    )}
                  </>
                )}
              </ErrorBoundary>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .tp-page{
          padding: 16px;
          background: #eef2f6;
          min-height: calc(100vh - 40px);
        }

        .tp-wrap{
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 14px;
          align-items: start;
          max-width: 1040px;
          margin: 0 auto;
        }

        .tp-leftCard{
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          box-shadow: 0 6px 18px rgba(15,23,42,0.06);
          padding: 16px;
        }

        .tp-titleRow{
          margin-bottom: 8px;
        }

        .tp-title{
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
        }

        .tp-subtitle{
          margin: 8px 0 0 0;
          font-size: 13px;
          color: #64748b;
          line-height: 1.45;
        }

        .tp-learn{
          display: inline-block;
          margin-left: 10px;
          padding: 3px 10px;
          border-radius: 999px;
          background: #f1f5f9;
          border: 1px solid #e2e8f0;
          color: #0f172a;
          font-weight: 700;
          font-size: 12px;
          cursor: default;
        }

        .tp-stepHeader{
          display: flex;
          gap: 10px;
          align-items: center;
          margin-top: 12px;
          padding: 10px 12px;
          border-radius: 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }

        .tp-stepHeaderTight{
          margin-top: 10px;
        }

        .tp-stepNum{
          width: 28px;
          height: 28px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          color: #fff;
          background: #2563eb;
          flex: 0 0 auto;
        }

        .tp-stepNumMuted{
          background: #93c5fd;
          color: #0f172a;
        }

        .tp-stepText{
          flex: 1;
        }

        .tp-stepTitle{
          font-weight: 900;
          color: #0f172a;
          font-size: 14px;
        }

        .tp-stepHint{
          font-size: 12px;
          color: #64748b;
          margin-top: 2px;
        }

        .tp-stepBody{
          margin-top: 10px;
        }

        .tp-warning{
          display: flex;
          gap: 10px;
          align-items: center;
          padding: 10px 12px;
          border-radius: 12px;
          background: #fff7ed;
          border: 1px solid #fed7aa;
          margin-top: 12px;
        }

        .tp-warningIcon{
          width: 26px;
          height: 26px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          background: #f59e0b;
          color: #fff;
          font-weight: 900;
          flex: 0 0 auto;
        }

        .tp-warningText{
          font-size: 12.5px;
          color: #7c2d12;
        }

        .tp-rightCol{
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .tp-banner{
          display: flex;
          align-items: center;
          gap: 10px;
          border-radius: 14px;
          padding: 12px 14px;
          border: 1px solid #e5e7eb;
          background: #fff;
          box-shadow: 0 6px 18px rgba(15,23,42,0.06);
        }

        .tp-bannerIcon{
          width: 28px;
          height: 28px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          color: #fff;
          flex: 0 0 auto;
        }

        .tp-bannerText{
          font-weight: 900;
          color: #0f172a;
        }

        .tp-bannerNeutral .tp-bannerIcon{
          background: #2563eb;
        }

        .tp-bannerAgree{
          background: #ecfdf5;
          border-color: #a7f3d0;
        }

        .tp-bannerAgree .tp-bannerIcon{
          background: #16a34a;
        }

        .tp-bannerDisagree{
          background: #fff7ed;
          border-color: #fdba74;
        }

        .tp-bannerDisagree .tp-bannerIcon{
          background: #ea580c;
        }

        .tp-card{
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          box-shadow: 0 6px 18px rgba(15,23,42,0.06);
          overflow: hidden;
        }

        .tp-cardHead{
          padding: 12px 14px 6px 14px;
          font-weight: 900;
          color: #0f172a;
          background: #ffffff;
        }

        .tp-cardIntro{
          padding: 0 14px 8px 14px;
          font-size: 12.5px;
          line-height: 1.45;
          color: #64748b;
          border-bottom: 1px solid #eef2f7;
        }

        .tp-cardBody{
          padding: 12px 14px;
        }

        .tp-tabBar{
          display: flex;
          gap: 8px;
          padding: 10px 14px 0 14px;
          background: #ffffff;
          flex-wrap: wrap;
        }

        .tp-tabBtn{
          border: 1px solid #dbeafe;
          background: #eff6ff;
          color: #1d4ed8;
          font-weight: 800;
          font-size: 12px;
          padding: 8px 12px;
          border-radius: 999px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .tp-tabBtn:hover:not(:disabled){
          background: #dbeafe;
        }

        .tp-tabBtnActive{
          background: #2563eb;
          color: #fff;
          border-color: #2563eb;
        }

        .tp-tabBtn:disabled{
          opacity: 0.5;
          cursor: not-allowed;
        }

        .tp-emptyBox{
          border-radius: 12px;
          border: 1px dashed #cbd5e1;
          padding: 12px;
          font-size: 13px;
          color: #475569;
          background: #f8fafc;
        }

        @media (max-width: 980px){
          .tp-wrap{
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}