// src/components/training/PatientInfoForm.tsx
import { PatientData } from "../types/diagnosis";

interface Props {
  patient: PatientData;
  onChange: (p: PatientData) => void;
}

const symptomFields: { key: keyof PatientData; label: string }[] = [
  { key: "cough", label: "Cough" },
  { key: "fever", label: "Fever" },
  { key: "fatigue", label: "Fatigue" },
  { key: "shortness_of_breath", label: "Shortness of breath" },
  { key: "chest_pain", label: "Chest pain" },
  { key: "headache", label: "Headache" },
  { key: "nausea", label: "Nausea" },
  { key: "vomiting", label: "Vomiting" },
  { key: "diarrhea", label: "Diarrhoea" },
  { key: "abdominal_pain", label: "Abdominal pain" },
  { key: "frequent_urination", label: "Frequent urination" },
  { key: "painful_urination", label: "Painful urination" },
  { key: "high_blood_pressure", label: "High blood pressure" },
  { key: "blurred_vision", label: "Blurred vision" },
  { key: "wheezing", label: "Wheezing" },
  { key: "runny_nose", label: "Runny nose" },
  { key: "sore_throat", label: "Sore throat" },
  { key: "muscle_aches", label: "Muscle aches" },
];

export default function PatientInfoForm({ patient, onChange }: Props) {
  const updateField = <K extends keyof PatientData>(
    key: K,
    value: PatientData[K]
  ) => {
    onChange({ ...patient, [key]: value });
  };

  const toggleSymptom = (key: keyof PatientData) => {
    const current = Number((patient as any)[key]) || 0;
    updateField(key, (current ? 0 : 1) as any);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Basic details */}
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ minWidth: 120 }}>
          <label
            style={{ display: "block", fontSize: 12, marginBottom: 4 }}
            htmlFor="age"
          >
            Age
          </label>
          <input
            id="age"
            type="number"
            min={0}
            value={patient.age ?? ""}
            onChange={(e) =>
              updateField("age", Number(e.target.value) || 0)
            }
            style={{
              width: "100%",
              padding: "4px 6px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid #d1d5db",
            }}
          />
        </div>

        <div style={{ minWidth: 120 }}>
          <label
            style={{ display: "block", fontSize: 12, marginBottom: 4 }}
            htmlFor="sex"
          >
            Sex
          </label>
          <select
            id="sex"
            value={patient.sex}
            onChange={(e) => updateField("sex", e.target.value as any)}
            style={{
              width: "100%",
              padding: "4px 6px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid #d1d5db",
            }}
          >
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
        </div>

        <div style={{ minWidth: 140 }}>
          <label
            style={{ display: "block", fontSize: 12, marginBottom: 4 }}
            htmlFor="temp"
          >
            Temperature (°C)
          </label>
          <input
            id="temp"
            type="number"
            step={0.1}
            value={patient.temperature ?? ""}
            onChange={(e) =>
              updateField("temperature", Number(e.target.value) || 0)
            }
            style={{
              width: "100%",
              padding: "4px 6px",
              fontSize: 12,
              borderRadius: 4,
              border: "1px solid #d1d5db",
            }}
          />
        </div>
      </div>

      {/* Symptoms in three columns */}
      <div>
        <p
          style={{
            fontSize: 12,
            fontWeight: 600,
            marginBottom: 4,
            marginTop: 4,
          }}
        >
          Symptoms
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 4,
            fontSize: 12,
          }}
        >
          {symptomFields.map((sym) => {
            const checked = Boolean((patient as any)[sym.key]);
            return (
              <label key={sym.key as string} style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSymptom(sym.key)}
                  style={{ marginRight: 4 }}
                />
                {sym.label}
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
