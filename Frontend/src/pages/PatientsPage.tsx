
// src/pages/PatientsPage.tsx
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

type Patient = {
  id: number;
  first_name: string;
  last_name: string;
  age?: number;
  sex?: string;
  postcode?: string;
  notes?: string;
};

const emptyForm: Partial<Patient> = {
  first_name: "",
  last_name: "",
  age: undefined,
  sex: "",
  postcode: "",
  notes: "",
};

type SortKey = "name" | "age" | "sex" | "postcode";

interface FormErrors {
  first_name?: string;
  last_name?: string;
  age?: string;
  sex?: string;
  postcode?: string;
}

const PAGE_SIZE = 10;

// Simple UK postcode regex – good enough for basic validation
const UK_POSTCODE_REGEX =
  /^([Gg][Ii][Rr] 0[Aa]{2}|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9]?[A-Za-z]?))))\s?[0-9][A-Za-z]{2}))$/;

// Same diagnosis list as Training Mode – for history
const DIAGNOSES = [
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

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [form, setForm] = useState<Partial<Patient>>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [diagnosisHistory, setDiagnosisHistory] = useState<string[]>([]);

  const navigate = useNavigate();

  const fullName = (p: Patient) =>
    `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();

  const validateForm = (data: Partial<Patient>): FormErrors => {
    const e: FormErrors = {};

    if (!data.first_name || !data.first_name.trim()) {
      e.first_name = "First name is required.";
    }
    if (!data.last_name || !data.last_name.trim()) {
      e.last_name = "Last name is required.";
    }

    if (data.age === undefined || data.age === null || data.age === ("" as any)) {
      e.age = "Age is required.";
    } else if (Number.isNaN(Number(data.age))) {
      e.age = "Age must be a number.";
    } else {
      const ageNum = Number(data.age);
      // 0–120 inclusive
      if (!Number.isInteger(ageNum) || ageNum < 0 || ageNum > 120) {
        e.age =
          "Age must be a whole number between 0 and 120 (e.g. 0, 4, 35, 90).";
      }
    }

    if (!data.sex || !data.sex.trim()) {
      e.sex = "Sex is required.";
    }

    if (!data.postcode || !data.postcode.trim()) {
      e.postcode = "Postcode is required.";
    } else {
      const pc = data.postcode.toUpperCase().trim();
      if (!UK_POSTCODE_REGEX.test(pc)) {
        e.postcode = "Please enter a valid UK postcode (e.g. CF11 6DT).";
      }
    }

    return e;
  };

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  // Load patients
  const reloadPatients = async () => {
    try {
      setLoading(true);
      const data = await api.getPatients();
      const list: Patient[] = Array.isArray(data)
        ? data
        : ((data as any).patients as Patient[]) || [];
      setPatients(list);
    } catch (err) {
      console.error("Failed to load patients", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadPatients();
  }, []);

  const handleChange = (field: keyof Patient, value: any) => {
    if (field === "age") {
      const num = value === "" ? undefined : Number(value);
      setForm((f) => ({ ...f, age: num }));
    } else {
      setForm((f) => ({ ...f, [field]: value }));
    }
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const toggleDiagnosis = (diag: string) => {
    setDiagnosisHistory((prev) =>
      prev.includes(diag) ? prev.filter((d) => d !== diag) : [...prev, diag]
    );
  };

  const buildNotesWithHistory = () => {
    const base = (form.notes || "").trim();
    const historyLine = diagnosisHistory.length
      ? `Past diagnoses: ${diagnosisHistory.join(", ")}`
      : "";

    return [base, historyLine].filter(Boolean).join("\n");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const validation = validateForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    try {
      setLoading(true);

      const payload = {
        first_name: form.first_name!.trim(),
        last_name: form.last_name!.trim(),
        age: form.age,
        sex: form.sex,
        postcode: form.postcode?.toUpperCase().trim(),
        notes: buildNotesWithHistory(),
        past_diagnoses: diagnosisHistory, // ✅ send structured diagnoses
      };

      if (editingId != null) {
        // UPDATE
        await api.updatePatient(editingId, payload);
        await reloadPatients();
        showStatus("Patient updated successfully.");
      } else {
        // CREATE
        await api.createPatient(payload);
        await reloadPatients();
        showStatus("Patient created successfully.");
      }

      setForm(emptyForm);
      setDiagnosisHistory([]);
      setEditingId(null);
      setSelectedPatient(null);
      setErrors({});
    } catch (err) {
      console.error("Failed to save patient", err);
      showStatus("Error: could not save patient.");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (p: Patient) => {
    setForm({
      first_name: p.first_name,
      last_name: p.last_name,
      age: p.age,
      sex: p.sex,
      postcode: p.postcode,
      notes: p.notes || "",
    });
    setDiagnosisHistory([]); // not parsing back from notes (kept simple)
    setEditingId(p.id);
    setSelectedPatient(p);
    setErrors({});
  };

  const handleDelete = async (p: Patient) => {
    const ok = window.confirm(
      `Are you sure you want to delete patient "${fullName(p)}"?`
    );
    if (!ok) return;

    try {
      setLoading(true);
      await api.deletePatient(p.id);
      await reloadPatients();
      if (selectedPatient?.id === p.id) setSelectedPatient(null);
      showStatus("Patient deleted.");
    } catch (err) {
      console.error("Failed to delete patient", err);
      showStatus("Error: could not delete patient.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelEdit = () => {
    setForm(emptyForm);
    setDiagnosisHistory([]);
    setEditingId(null);
    setErrors({});
  };

  const handleViewOnMap = (p: Patient) => {
    if (!p.postcode) return;
    const pc = encodeURIComponent(p.postcode);
    navigate(`/map?postcode=${pc}`);
  };

  // Filter, sort, paginate
  const filteredAndSorted = useMemo(() => {
    const term = search.trim().toLowerCase();
    let list = [...patients];

    if (term) {
      list = list.filter((p) => {
        const name = fullName(p).toLowerCase();
        const pc = (p.postcode || "").toLowerCase();
        return name.includes(term) || pc.includes(term);
      });
    }

    list.sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";

      switch (sortKey) {
        case "name":
          va = fullName(a).toLowerCase();
          vb = fullName(b).toLowerCase();
          break;
        case "age":
          va = a.age ?? 0;
          vb = b.age ?? 0;
          break;
        case "sex":
          va = (a.sex || "").toLowerCase();
          vb = (b.sex || "").toLowerCase();
          break;
        case "postcode":
          va = (a.postcode || "").toLowerCase();
          vb = (b.postcode || "").toLowerCase();
          break;
      }

      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }, [patients, search, sortKey, sortDir]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);

  const pageItems = filteredAndSorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const changeSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sortLabel = (key: SortKey) => {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

  const inputBorder = (field: keyof FormErrors) =>
    errors[field]
      ? { borderColor: "#dc2626", outline: "none" }
      : { borderColor: "#d1d5db" };

  return (
    <div>
      <h1 className="text-xl font-semibold mb-1">Patients</h1>
      <p className="text-sm text-gray-600 mb-4">
        Manage patient records (GP only). This dataset is intentionally small
        and de-identified for educational use only; it is not intended for live
        clinical deployment.
      </p>

      {statusMessage && (
        <div className="mb-3 text-xs text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2 inline-block">
          {statusMessage}
        </div>
      )}

      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        {/* Left: list + details */}
        <div
          style={{
            flex: 3,
            backgroundColor: "white",
            padding: 16,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            boxShadow: "0 4px 10px rgba(15,23,42,0.05)",
            display: "flex",
            flexDirection: "column",
            minHeight: 260,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 8,
              alignItems: "center",
            }}
          >
            <h2 style={{ fontSize: 15, fontWeight: 600 }}>Patient List</h2>
            <input
              type="text"
              placeholder="Search by name or postcode…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                fontSize: 12,
                padding: "4px 8px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                minWidth: 220,
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 16, flex: 1 }}>
            {/* Table */}
            <div style={{ flex: 2, overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13,
                }}
              >
                <thead>
                  <tr
                    style={{
                      textAlign: "left",
                      borderBottom: "1px solid #e5e7eb",
                    }}
                  >
                    <th
                      style={{ padding: "6px 4px", cursor: "pointer" }}
                      onClick={() => changeSort("name")}
                    >
                      Name{sortLabel("name")}
                    </th>
                    <th
                      style={{ padding: "6px 4px", cursor: "pointer" }}
                      onClick={() => changeSort("age")}
                    >
                      Age{sortLabel("age")}
                    </th>
                    <th
                      style={{ padding: "6px 4px", cursor: "pointer" }}
                      onClick={() => changeSort("sex")}
                    >
                      Sex{sortLabel("sex")}
                    </th>
                    <th
                      style={{ padding: "6px 4px", cursor: "pointer" }}
                      onClick={() => changeSort("postcode")}
                    >
                      Postcode{sortLabel("postcode")}
                    </th>
                    <th style={{ padding: "6px 4px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: "10px 4px",
                          fontSize: 12,
                          color: "#6b7280",
                        }}
                      >
                        {loading
                          ? "Loading patients…"
                          : "No patients found. Add a new patient on the right."}
                      </td>
                    </tr>
                  ) : (
                    pageItems.map((p) => (
                      <tr
                        key={p.id}
                        style={{
                          borderTop: "1px solid #f3f4f6",
                          cursor: "pointer",
                          backgroundColor:
                            selectedPatient?.id === p.id
                              ? "#eff6ff"
                              : "transparent",
                        }}
                        onClick={() => setSelectedPatient(p)}
                      >
                        <td style={{ padding: "6px 4px" }}>{fullName(p)}</td>
                        <td style={{ padding: "6px 4px" }}>{p.age ?? ""}</td>
                        <td style={{ padding: "6px 4px" }}>{p.sex ?? ""}</td>
                        <td style={{ padding: "6px 4px" }}>{p.postcode ?? ""}</td>
                        <td style={{ padding: "6px 4px", fontSize: 12 }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(p);
                            }}
                            style={{
                              marginRight: 8,
                              border: "none",
                              background: "none",
                              color: "#0369a1",
                              cursor: "pointer",
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(p);
                            }}
                            style={{
                              border: "none",
                              background: "none",
                              color: "#b91c1c",
                              cursor: "pointer",
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* Pagination */}
              {filteredAndSorted.length > PAGE_SIZE && (
                <div
                  style={{
                    marginTop: 8,
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                  }}
                >
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: "1px solid #d1d5db",
                      backgroundColor:
                        currentPage === 1 ? "#f9fafb" : "white",
                      cursor: currentPage === 1 ? "default" : "pointer",
                    }}
                  >
                    Prev
                  </button>
                  <span>
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(totalPages, p + 1))
                    }
                    style={{
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: "1px solid #d1d5db",
                      backgroundColor:
                        currentPage === totalPages ? "#f9fafb" : "white",
                      cursor:
                        currentPage === totalPages ? "default" : "pointer",
                    }}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {/* Details drawer */}
            <div
              style={{
                flex: 1.4,
                borderLeft: "1px solid #e5e7eb",
                paddingLeft: 12,
                fontSize: 12,
              }}
            >
              <h3
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 6,
                }}
              >
                Patient details
              </h3>
              {!selectedPatient ? (
                <p style={{ color: "#6b7280" }}>
                  Click a patient row to view details here.
                </p>
              ) : (
                <div style={{ lineHeight: 1.6 }}>
                  <p>
                    <strong>Name:</strong> {fullName(selectedPatient)}
                  </p>
                  <p>
                    <strong>Age:</strong> {selectedPatient.age}
                  </p>
                  <p>
                    <strong>Sex:</strong> {selectedPatient.sex}
                  </p>
                  <p>
                    <strong>Postcode:</strong> {selectedPatient.postcode}
                  </p>
                  {selectedPatient.notes && (
                    <p>
                      <strong>Notes:</strong> {selectedPatient.notes}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handleViewOnMap(selectedPatient)}
                    style={{
                      marginTop: 8,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "none",
                      backgroundColor: "#0369a1",
                      color: "white",
                      fontSize: 11,
                      cursor: "pointer",
                    }}
                  >
                    🗺️ View on Disease Map
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: form */}
        <div
          style={{
            flex: 2,
            backgroundColor: "white",
            padding: 16,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            boxShadow: "0 4px 10px rgba(15,23,42,0.05)",
          }}
        >
          <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>
            {editingId ? "Edit patient" : "Add new patient"}
          </h2>

          <form onSubmit={handleSubmit}>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <div style={{ flex: 1 }}>
                <label
                  style={{ fontSize: 11, display: "block", marginBottom: 2 }}
                >
                  First name
                </label>
                <input
                  type="text"
                  value={form.first_name ?? ""}
                  onChange={(e) => handleChange("first_name", e.target.value)}
                  style={{
                    width: "100%",
                    fontSize: 13,
                    padding: "6px 8px",
                    borderRadius: 6,
                    borderWidth: 1,
                    ...inputBorder("first_name"),
                  }}
                />
                {errors.first_name ? (
                  <p style={{ color: "#b91c1c", fontSize: 11 }}>
                    {errors.first_name}
                  </p>
                ) : (
                  <p style={{ color: "#6b7280", fontSize: 11 }}>
                    Enter the patient&apos;s given name.
                  </p>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label
                  style={{ fontSize: 11, display: "block", marginBottom: 2 }}
                >
                  Last name
                </label>
                <input
                  type="text"
                  value={form.last_name ?? ""}
                  onChange={(e) => handleChange("last_name", e.target.value)}
                  style={{
                    width: "100%",
                    fontSize: 13,
                    padding: "6px 8px",
                    borderRadius: 6,
                    borderWidth: 1,
                    ...inputBorder("last_name"),
                  }}
                />
                {errors.last_name ? (
                  <p style={{ color: "#b91c1c", fontSize: 11 }}>
                    {errors.last_name}
                  </p>
                ) : (
                  <p style={{ color: "#6b7280", fontSize: 11 }}>
                    Enter the family name / surname.
                  </p>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <div style={{ width: 90 }}>
                <label
                  style={{ fontSize: 11, display: "block", marginBottom: 2 }}
                >
                  Age
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={form.age ?? ""}
                  onChange={(e) => handleChange("age", e.target.value)}
                  style={{
                    width: "100%",
                    fontSize: 13,
                    padding: "6px 8px",
                    borderRadius: 6,
                    borderWidth: 1,
                    ...inputBorder("age"),
                  }}
                />
                {errors.age ? (
                  <p style={{ color: "#b91c1c", fontSize: 11 }}>
                    {errors.age}
                  </p>
                ) : (
                  <p style={{ color: "#6b7280", fontSize: 11 }}>
                    Whole number between 0 and 120 (e.g. 0, 4, 35, 90).
                  </p>
                )}
              </div>

              <div style={{ width: 120 }}>
                <label
                  style={{ fontSize: 11, display: "block", marginBottom: 2 }}
                >
                  Sex
                </label>
                <select
                  value={form.sex ?? ""}
                  onChange={(e) => handleChange("sex", e.target.value)}
                  style={{
                    width: "100%",
                    fontSize: 13,
                    padding: "6px 8px",
                    borderRadius: 6,
                    borderWidth: 1,
                    ...inputBorder("sex"),
                  }}
                >
                  <option value="">Select…</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {errors.sex ? (
                  <p style={{ color: "#b91c1c", fontSize: 11 }}>
                    {errors.sex}
                  </p>
                ) : (
                  <p style={{ color: "#6b7280", fontSize: 11 }}>
                    Required for basic demographic context.
                  </p>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <label
                  style={{ fontSize: 11, display: "block", marginBottom: 2 }}
                >
                  Postcode
                </label>
                <input
                  type="text"
                  value={form.postcode ?? ""}
                  onChange={(e) => handleChange("postcode", e.target.value)}
                  style={{
                    width: "100%",
                    fontSize: 13,
                    padding: "6px 8px",
                    borderRadius: 6,
                    borderWidth: 1,
                    textTransform: "uppercase",
                    ...inputBorder("postcode"),
                  }}
                />
                {errors.postcode ? (
                  <p style={{ color: "#b91c1c", fontSize: 11 }}>
                    {errors.postcode}
                  </p>
                ) : (
                  <p style={{ color: "#6b7280", fontSize: 11 }}>
                    Enter a UK postcode, e.g. CF11 6DT.
                  </p>
                )}
              </div>
            </div>

            <div style={{ marginBottom: 8 }}>
              <label
                style={{ fontSize: 11, display: "block", marginBottom: 2 }}
              >
                Notes
              </label>
              <textarea
                value={form.notes ?? ""}
                onChange={(e) => handleChange("notes", e.target.value)}
                rows={3}
                style={{
                  width: "100%",
                  fontSize: 13,
                  padding: "6px 8px",
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  resize: "vertical",
                }}
              />
              <p style={{ color: "#6b7280", fontSize: 11 }}>
                Optional: include allergies, long-term conditions or other
                relevant context.
              </p>
            </div>

            {/* Past diagnoses list */}
            <div style={{ marginBottom: 8 }}>
              <label
                style={{ fontSize: 11, display: "block", marginBottom: 4 }}
              >
                Past diagnoses (optional)
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                  gap: 4,
                  maxHeight: 140,
                  overflowY: "auto",
                  padding: 6,
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  backgroundColor: "#f9fafb",
                }}
              >
                {DIAGNOSES.map((d) => (
                  <label
                    key={d}
                    style={{
                      fontSize: 11,
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={diagnosisHistory.includes(d)}
                      onChange={() => toggleDiagnosis(d)}
                    />
                    <span>{d}</span>
                  </label>
                ))}
              </div>
              <p style={{ color: "#6b7280", fontSize: 11, marginTop: 2 }}>
                Tick any known diagnoses to build a clearer health history. They
                will be saved into the notes field and also stored structurally
                for the disease map.
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: "6px 14px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: loading ? "#93c5fd" : "#0369a1",
                  color: "white",
                  fontSize: 13,
                  cursor: loading ? "default" : "pointer",
                }}
              >
                {editingId ? "Save changes" : "Create"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    backgroundColor: "white",
                    color: "#374151",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
