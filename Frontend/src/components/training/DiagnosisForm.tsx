// src/components/training/DiagnosisForm.tsx
import { FormEvent, useState } from "react";
import { api } from "../../api";
import { PatientData, PredictionResponse } from "../types/diagnosis";

interface Props {
  patient: PatientData;
  onResult: (result: PredictionResponse | null) => void;
}

/**
 * Full list of educational diagnoses supported by the backend model.
 * These labels should match the backend diagnosis labels as closely as possible.
 */
const DIAGNOSIS_OPTIONS: string[] = [
  "Influenza",
  "Pneumonia",
  "COVID-19",
  "Bronchitis",
  "Common Cold",
  "Sinusitis",
  "Otitis Media",
  "Allergic Rhinitis",
  "Gastroenteritis",
  "Appendicitis",
  "UTI",
  "Kidney Infection (Pyelonephritis)",
  "Migraine",
  "Diabetes",
  "Hypertension",
  "Asthma",
  "Sepsis",
  "Anxiety / Panic Attack",
];

export default function DiagnosisForm({ patient, onResult }: Props) {
  const [studentDiagnosis, setStudentDiagnosis] = useState<string>("");
  const [studentConfidence, setStudentConfidence] = useState<number>(80);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!studentDiagnosis) {
      setError("Please select your diagnosis before submitting.");
      return;
    }

    const symptoms: Record<string, boolean> = {
      cough: !!patient.cough,
      fever: !!patient.fever,
      fatigue: !!patient.fatigue,
      shortness_of_breath: !!patient.shortness_of_breath,
      chest_pain: !!patient.chest_pain,
      headache: !!patient.headache,
      nausea: !!patient.nausea,
      vomiting: !!patient.vomiting,
      diarrhea: !!patient.diarrhea,
      abdominal_pain: !!patient.abdominal_pain,
      frequent_urination: !!patient.frequent_urination,
      painful_urination: !!patient.painful_urination,
      high_blood_pressure: !!patient.high_blood_pressure,
      blurred_vision: !!patient.blurred_vision,
      wheezing: !!patient.wheezing,
      runny_nose: !!patient.runny_nose,
      sore_throat: !!patient.sore_throat,
      muscle_aches: !!patient.muscle_aches,
    };

    const payload = {
      age: patient.age,
      sex: patient.sex,
      temperature: patient.temperature,
      symptoms,
    };

    try {
      setLoading(true);

      // 1) Call backend AI
      const res = await api.submitDiagnosis(payload);
      const ai = (res as any)?.ai || res;

      const aiDiagnosis: string = String(ai?.diagnosis ?? "");
      const aiConfidence: number = Number(ai?.confidence ?? 0);
      const probabilities: Record<string, number> =
        ai?.probabilities && typeof ai.probabilities === "object"
          ? ai.probabilities
          : {};
      const explanation = ai?.explanation ?? null;

      if (!aiDiagnosis) {
        throw new Error("The AI response did not include a diagnosis.");
      }

      const isMatch =
        aiDiagnosis.trim().toLowerCase() ===
        studentDiagnosis.trim().toLowerCase();

      const prediction: PredictionResponse = {
        ai_diagnosis: aiDiagnosis,
        ai_confidence: aiConfidence,
        student_diagnosis: studentDiagnosis,
        student_confidence: studentConfidence,
        probabilities,
        explanation,
        correct: isMatch,
      };

      // 2) Save attempt for analytics (non-critical)
      try {
        await api.saveTrainingAttempt({
          student_diagnosis: studentDiagnosis,
          student_confidence: studentConfidence,
          case_input: payload,
        });
      } catch (err) {
        throw new Error("Feedback was calculated but the attempt could not be saved. Please retry.");
      }

      // 3) Update UI
      onResult(prediction);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message || "Failed to get AI prediction. Please try again."
      );
      onResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label
            htmlFor="student-diagnosis"
            style={{ display: "block", fontSize: 12, marginBottom: 4 }}
          >
            Your diagnosis
          </label>
          <select
            id="student-diagnosis"
            value={studentDiagnosis}
            onChange={(e) => setStudentDiagnosis(e.target.value)}
            style={{
              width: "100%",
              padding: "4px 6px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid #d1d5db",
            }}
          >
            <option value="">Select diagnosis…</option>
            {DIAGNOSIS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div style={{ flex: 1 }}>
          <label
            htmlFor="confidence"
            style={{ display: "block", fontSize: 12, marginBottom: 4 }}
          >
            Your confidence ({studentConfidence}%)
          </label>
          <input
            id="confidence"
            type="range"
            min={0}
            max={100}
            value={studentConfidence}
            onChange={(e) => setStudentConfidence(Number(e.target.value))}
            style={{ width: "100%" }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "6px 12px",
            fontSize: 12,
            borderRadius: 4,
            border: "none",
            backgroundColor: "#2563eb",
            color: "white",
            cursor: loading ? "not-allowed" : "pointer",
            height: 30,
            alignSelf: "flex-end",
          }}
        >
          {loading ? "Comparing..." : "Submit & Compare"}
        </button>
      </div>

      {error && (
        <p style={{ color: "#b91c1c", fontSize: 11, marginTop: 6 }}>{error}</p>
      )}
    </form>
  );
}