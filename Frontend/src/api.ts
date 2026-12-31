// src/api.ts

// Base URL for your Flask backend
export const API_BASE = "/api";
function csrfToken(): string {
  const cookie = document.cookie.split("; ").find(v => v.startsWith("csrf_access_token="));
  return cookie ? decodeURIComponent(cookie.slice("csrf_access_token=".length)) : "";
}
async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = csrfToken();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("X-CSRF-TOKEN", token);
  const res = await fetch(`${API_BASE}${path}`, { ...options, credentials: "same-origin", headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || data?.error || data?.msg || `Request failed with status ${res.status}`);
  return data as T;
}

// --------------------------------------------------------
// CORE TYPES
// --------------------------------------------------------
export interface User {
  id: number;
  email: string;
  role: string;
}

export interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  full_name?: string;
  age?: number;
  sex?: string;
  postcode?: string;
  notes?: string;
  created_at?: string;
}

// --------------------------------------------------------
// MAP TYPES (MATCH backend /map response)
// backend returns: { success: true, cases: [{ diagnosis, postcode, lat, lng, count }] }
// --------------------------------------------------------
export interface MapCase {
  diagnosis: string;
  postcode: string;
  lat: number;
  lng: number;
  count: number;
}

export interface MapCasesResponse {
  success: boolean;
  cases: MapCase[];
}

// --------------------------------------------------------
// OVERVIEW V2 TYPES
// --------------------------------------------------------
export type RangeKey = "7d" | "30d" | "all";

export interface OverviewV2Response {
  success: boolean;
  range: string;
  range_label: string;

  totals: {
    total_patients: number;
    total_diagnoses: number;
    training_attempts: number;
    accuracy: number;
    avg_student_confidence: number;
  };

  patient_growth: { date: string; cumulative_count: number }[];

  training_performance: {
    total: number;
    correct: number;
    incorrect: number;
  };

  diagnosis_frequency: { diagnosis: string; count: number }[];

  recent_activity: {
    patients: {
      id: number;
      full_name: string;
      postcode?: string;
      created_at?: string;
    }[];
    attempts: {
      id: number;
      timestamp?: string;
      student_diagnosis?: string;
      student_confidence?: number;
      ai_diagnosis?: string;
      ai_confidence?: number;
      correct: boolean;
    }[];
  };

  data_quality: {
    pct_with_postcode: number;
    pct_geocodable: number;
    pct_with_timestamp: number;
  };

  model_info: {
    model_name: string;
    version: string;
    last_updated: string;
    notes: string;
  };

  risk_summary: {
    high: number;
    medium: number;
    low: number;
  };

  generated_at: string;
}

// --------------------------------------------------------
// TRAINING MODE (STUDENT STATS)
// --------------------------------------------------------
export interface TrainingStatsDiagnosisFreq {
  diagnosis: string;
  count: number;
}

export interface TrainingStats {
  total_attempts: number;
  correct_attempts: number;
  incorrect_attempts: number;
  accuracy: number; // 0–100
  avg_confidence: number; // 0–100
  last_attempt_at?: string | null;

  // ✅ REQUIRED for Analytics page (dict form)
  diagnosis_distribution: Record<string, number>;

  // ✅ Keep legacy list form (optional)
  diagnosis_frequency?: TrainingStatsDiagnosisFreq[];
}

// --------------------------------------------------------
// SUPERVISOR TYPES
// --------------------------------------------------------
export interface StudentPerformanceStats {
  total_attempts: number;
  correct_attempts: number;
  accuracy: number;
  avg_confidence: number;
  red_flags: number;
}

export interface StudentPerformanceEntry {
  student: {
    id: number;
    email: string;
    role: string;
  };
  stats: StudentPerformanceStats;
}

export interface SupervisorLeaderboardEntry {
  student: {
    id: number;
    email: string;
  };
  total_attempts: number;
  correct_attempts: number;
  accuracy: number;
}

export interface ReviewQueueItem {
  attempt_id: number;
  timestamp: string | null;
  student: {
    id: number | null;
    email: string | null;
  };
  student_diagnosis: string | null;
  student_confidence: number | null;
  ai_diagnosis: string | null;
  ai_confidence: number | null;
  correct: boolean;
}

export interface SupervisorTaskDto {
  id: number;
  title: string;
  description: string | null;
  status: string;
  progress_current: number;
  progress_target: number;
  due_date: string | null;
  created_at: string | null;
  student_id: number;
  assigned_by_id: number | null;
  student?:
    | {
        id: number;
        email: string;
        role: string;
      }
    | null;
  assigned_by?:
    | {
        id: number;
        email: string;
        role: string;
      }
    | null;
}

// --------------------------------------------------------
// MODELS & EXPLAINABILITY TYPES
// --------------------------------------------------------
export interface GlobalImportanceEntry {
  feature: string;
  importance: number; // 0–1
}

export interface TrainingDataMeta {
  type: string;
  size?: number;
  notes?: string;
}

export interface ModelSummary {
  id: string;
  display_name: string;
  kind: "rule_based" | "ml" | "hybrid" | string;
  status: "stable" | "experimental" | string;
  notes: string;

  input_features: string[];
  output_description: string;
  training_data: TrainingDataMeta;

  global_importance?: GlobalImportanceEntry[];
  limitations: string[];

  version?: string;
}

export interface ModelsSummaryResponse {
  models: ModelSummary[];
  success?: boolean;
  generated_at?: string;
}

export interface ModelOverallMetrics {
  model_id: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface PerDiagnosisModelMetric {
  model_id: string;
  accuracy: number;
}

export interface DiagnosisMetricsBlock {
  diagnosis: string;
  metrics: PerDiagnosisModelMetric[];
}

export interface ModelsMetricsResponse {
  overall: ModelOverallMetrics[];
  per_diagnosis: DiagnosisMetricsBlock[];
  success?: boolean;
}

// --------------------------------------------------------
// ADMIN / SETTINGS TYPES
// --------------------------------------------------------
export interface AdminUserDto {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
}

export interface SystemSettingsDto {
  clinic_name?: string;
  timezone?: string;
  default_postcode_area?: string;
  language?: string;
  training_case_pack?: string;

  ai_mode?: "rule_based" | "ml_logreg" | "ml_rf";
  ai_confidence_threshold?: number;
  ai_explanation_level?: "minimal" | "standard" | "detailed";

  training_leaderboard_enabled?: boolean;
  training_confidence_scoring?: boolean;
  anonymise_names?: boolean;
  age_band_only?: boolean;

  retention_days?: number;
}

// --------------------------------------------------------
// API OBJECT
// --------------------------------------------------------
export const api = {
  // ------------------------
  // Auth
  // ------------------------
  me: () => request<User>("/auth/me"),

  login: (
    email: string,
    password: string,
    remember: boolean
  ): Promise<User> =>
    request<any>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, remember }),
    }).then((data) => ({id: Number(data.id), email: data.email, role: data.role})),
  logout: () => request<{success: boolean}>("/auth/logout", { method: "POST" }),

  // ------------------------
  // Patients (ROBUST)
  // ------------------------
  getPatients: async (): Promise<Patient[]> => {
    const data = await request<any>("/patients");
    if (Array.isArray(data)) return data as Patient[];
    if (data && Array.isArray(data.patients)) return data.patients as Patient[];
    return [];
  },

  getPatient: (id: number) => request<Patient>(`/patients/${id}`),

  createPatient: (payload: Partial<Patient> & { past_diagnoses?: string[] }) =>
    request<Patient>("/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePatient: (id: number, payload: Partial<Patient> & { past_diagnoses?: string[] }) =>
    request<Patient>(`/patients/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deletePatient: (id: number) =>
    request<{ success: boolean }>(`/patients/${id}`, {
      method: "DELETE",
    }),

  // ------------------------
  // Disease Map (FIXED SHAPE)
  // ------------------------
  getMapCases: () => request<MapCasesResponse>("/map"),

  // ------------------------
  // Overview (legacy + v2)
  // ------------------------
  getOverview: () => request<any>("/analytics/overview"),

  getOverviewV2: (range: RangeKey) =>
    request<OverviewV2Response>(`/analytics/overview-v2?range=${range}`),

  exportOverviewJsonUrl: () => `${API_BASE}/analytics/export/overview.json`,
  exportOverviewCsvUrl: () => `${API_BASE}/analytics/export/overview.csv`,

  // ------------------------
  // Training Mode
  // ------------------------
  submitDiagnosis: (payload: any) =>
    request("/training/predict", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  saveTrainingAttempt: (payload: {
    student_diagnosis: string;
    student_confidence: number;
    case_input: { age: number; sex: string; temperature: number; symptoms: Record<string, boolean> };
  }) =>
    request("/training/attempt", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getTrainingStats: () => request<TrainingStats>("/training/stats"),

  // ------------------------
  // Supervisor / educator tools
  // ------------------------
  getSupervisorPerformance: () =>
    request<{ success: boolean; students: StudentPerformanceEntry[] }>(
      "/supervisor/students/performance"
    ),

  getSupervisorReviewQueue: () =>
    request<{ success: boolean; items: ReviewQueueItem[] }>("/supervisor/review-queue"),

  getSupervisorLeaderboard: () =>
    request<{ success: boolean; leaderboard: SupervisorLeaderboardEntry[] }>(
      "/supervisor/leaderboard"
    ),

  getSupervisorTasks: (studentId?: number, status?: string) => {
    const params = new URLSearchParams();
    if (studentId) params.append("student_id", String(studentId));
    if (status) params.append("status", status);
    const qs = params.toString();
    const suffix = qs ? `?${qs}` : "";
    return request<{ success: boolean; tasks: SupervisorTaskDto[] }>(
      `/supervisor/tasks${suffix}`
    );
  },

  // ------------------------
  // Models & Explainability
  // ------------------------
  getModelsSummary: () => request<ModelsSummaryResponse>("/models/summary"),

  getModelsMetrics: () => request<ModelsMetricsResponse>("/models/metrics"),

  // ------------------------
  // Admin: Users & Roles
  // ------------------------
  getAdminUsers: () =>
    request<{ success: boolean; users: AdminUserDto[] }>("/admin/users"),

  updateAdminUser: (userId: number, body: { role?: string; is_active?: boolean }) =>
    request<{ success: boolean; user: AdminUserDto }>(`/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // ------------------------
  // Admin: System Settings
  // ------------------------
  getSystemSettings: () =>
    request<{ success: boolean; settings: SystemSettingsDto }>("/admin/settings"),

  updateSystemSettings: (settings: SystemSettingsDto) =>
    request<{ success: boolean; settings: SystemSettingsDto }>("/admin/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
};
