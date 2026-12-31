// src/components/types/diagnosis.ts

// -------------------- Training mode patient data --------------------
export interface PatientData {
  age: number;
  sex: "M" | "F";
  temperature: number;

  cough: number;
  fever: number;
  fatigue: number;
  shortness_of_breath: number;
  chest_pain: number;
  headache: number;
  nausea: number;
  vomiting: number;
  diarrhea: number;
  abdominal_pain: number;
  frequent_urination: number;
  painful_urination: number;
  high_blood_pressure: number;
  blurred_vision: number;
  wheezing: number;
  runny_nose: number;
  sore_throat: number;
  muscle_aches: number;
}

// -------------------- Training prediction response --------------------
export interface ExplanationFeature {
  name?: string;
  label?: string;
  feature?: string;
  importance?: number;
}

export interface AlternativeDiagnosis {
  name?: string;
  diagnosis?: string;
  probability?: number;
  confidence?: number;
}

export interface Explanation {
  key_features?: ExplanationFeature[];
  learning_points?: string[];
  teaching_points?: string[];
  key_symptoms_present?: string[];
  matched_symptoms?: string[];
  about?: string;
  explanation_text?: string;
  explanation?: string;
  summary?: string;
  reasoning?: string;
  most_influential_factors?: Array<string | ExplanationFeature>;
  alternative_diagnoses?: AlternativeDiagnosis[];
}

export interface PredictionResponse {
  ai_diagnosis: string;
  ai_confidence: number;
  student_diagnosis: string;
  student_confidence: number;
  probabilities: Record<string, number>;
  explanation?: string | Explanation | null;
  correct?: boolean;
}

// -------------------- Training analytics --------------------
export interface AnalyticsData {
  total_attempts: number;
  correct_attempts: number;
  avg_confidence: number; // 0–100
  diagnosis_distribution: Record<string, number>;
}

export interface AnalyticsResponse {
  success: boolean;
  analytics: AnalyticsData;
}

// -------------------- Map cases --------------------
export interface MapCase {
  diagnosis: string;
  lat: number;
  lng: number;
  count: number;
  /** Postcode prefix used for aggregation (e.g. CF11). Optional for backward compatibility. */
  postcode?: string;
}

export interface MapCasesResponse {
  success: boolean;
  cases: MapCase[];
}

// -------------------- Diagnosis → top symptoms mapping --------------------

// All symptom keys (exclude age, sex, temperature)
export type SymptomKey = Exclude<
  keyof PatientData,
  "age" | "sex" | "temperature"
>;

// For each diagnosis, list the most characteristic symptoms
export const DIAGNOSIS_SYMPTOMS: Record<string, SymptomKey[]> = {
  Influenza: [
    "fever",
    "fatigue",
    "cough",
    "headache",
    "muscle_aches",
    "sore_throat",
    "runny_nose",
  ],
  Pneumonia: [
    "fever",
    "cough",
    "chest_pain",
    "shortness_of_breath",
    "fatigue",
    "headache",
  ],
  "COVID-19": [
    "fever",
    "cough",
    "fatigue",
    "shortness_of_breath",
    "headache",
    "muscle_aches",
    "sore_throat",
  ],
  Bronchitis: [
    "cough",
    "wheezing",
    "chest_pain",
    "fatigue",
    "sore_throat",
    "runny_nose",
  ],
  "Common Cold": [
    "runny_nose",
    "sore_throat",
    "cough",
    "fatigue",
    "headache",
  ],
  Sinusitis: ["headache", "sore_throat", "cough", "fatigue"],
  "Otitis Media": ["fever", "headache", "sore_throat", "fatigue"],
  "Allergic Rhinitis": [
    "runny_nose",
    "sore_throat",
    "cough",
    "headache",
    "fatigue",
  ],
  Gastroenteritis: [
    "nausea",
    "vomiting",
    "diarrhea",
    "abdominal_pain",
    "fever",
  ],
  Appendicitis: ["abdominal_pain", "nausea", "vomiting", "fever"],
  UTI: ["painful_urination", "frequent_urination", "abdominal_pain", "fever"],
  "Kidney Infection (Pyelonephritis)": [
    "fever",
    "abdominal_pain",
    "vomiting",
    "frequent_urination",
    "painful_urination",
  ],
  Migraine: ["headache", "nausea", "vomiting", "blurred_vision", "fatigue"],
  Diabetes: ["frequent_urination", "blurred_vision", "fatigue", "nausea"],
  Hypertension: [
    "high_blood_pressure",
    "headache",
    "blurred_vision",
    "chest_pain",
    "shortness_of_breath",
  ],
  Asthma: ["wheezing", "shortness_of_breath", "chest_pain", "cough", "fatigue"],
  Sepsis: ["fever", "fatigue", "shortness_of_breath", "chest_pain"],
  "Anxiety / Panic Attack": [
    "chest_pain",
    "shortness_of_breath",
    "headache",
    "nausea",
    "fatigue",
  ],
};