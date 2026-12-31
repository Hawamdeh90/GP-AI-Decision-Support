// src/pages/SystemSettingsPage.tsx
import { useEffect, useState } from "react";
import { api, SystemSettingsDto } from "../api";

export default function SystemSettingsPage() {
  const [settings, setSettings] = useState<SystemSettingsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const loadSettings = () => {
    setLoading(true);
    setSaved(false);

    api
      .getSystemSettings()
      .then((res) => {
        setSettings(res.settings);
        setError(null);
      })
      .catch((err: any) => {
        setSettings(null);
        setError(err?.message || "Failed to load system settings");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateField = <K extends keyof SystemSettingsDto>(
    field: K,
    value: SystemSettingsDto[K]
  ) => {
    setSettings((prev) => {
      if (!prev) return prev;
      return { ...prev, [field]: value };
    });
    setSaved(false);
  };

  const save = () => {
    if (!settings) return;
    setSaving(true);
    setSaved(false);

    api
      .updateSystemSettings(settings)
      .then((res) => {
        setSettings(res.settings);
        setSaved(true);
        setError(null);
      })
      .catch((err: any) => {
        setError(err?.message || "Failed to save settings");
      })
      .finally(() => setSaving(false));
  };

  // Loading state
  if (loading) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
          <div className="text-sm text-gray-600">Loading system settings…</div>
        </div>
      </div>
    );
  }

  // Error state (no settings)
  if (!settings) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 space-y-3">
          <div className="text-sm text-red-600">
            {error || "Failed to load system settings."}
          </div>
          <button
            onClick={loadSettings}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const confidence = settings.ai_confidence_threshold ?? 0.7;

  return (
    <div className="p-6">
      <main className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 bg-slate-900 text-white">
            <div className="text-[11px] uppercase tracking-wide opacity-90">
              Administration
            </div>
            <h1 className="text-xl md:text-2xl font-semibold mt-1">
              System Settings
            </h1>
            <p className="text-sm text-slate-200 mt-2 max-w-3xl leading-relaxed">
              Prototype settings (stored preferences, not implemented clinical controls). Configure demonstration metadata and
              data/privacy policies. These options support your ethical,
              professional and pedagogical arguments.
            </p>
          </div>

          <div className="px-6 py-4 space-y-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <span className="font-semibold">Prototype note:</span> Settings are
              designed for teaching and evaluation on synthetic cases. They are
              not clinically validated for real-world deployment.
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {saved && !error && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                Saved ✓
              </div>
            )}
          </div>
        </header>

        {/* Grid layout for sections */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* GENERAL */}
          <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">General</h2>
              <span className="text-[11px] text-slate-500">Clinic profile</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Clinic name">
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={settings.clinic_name || ""}
                  onChange={(e) => updateField("clinic_name", e.target.value)}
                />
              </Field>

              <Field label="Timezone">
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={settings.timezone || ""}
                  onChange={(e) => updateField("timezone", e.target.value)}
                />
              </Field>

              <Field label="Default postcode area">
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={settings.default_postcode_area || ""}
                  onChange={(e) =>
                    updateField("default_postcode_area", e.target.value)
                  }
                />
              </Field>

              <Field label="Language">
                <select
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  value={settings.language || "en"}
                  onChange={(e) => updateField("language", e.target.value)}
                >
                  <option value="en">English</option>
                  <option value="ar">Arabic (future)</option>
                </select>
              </Field>
            </div>
          </section>

          {/* AI BEHAVIOUR */}
          <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                AI behaviour
              </h2>
              <span className="text-[11px] text-slate-500">
                Safety & interpretability
              </span>
            </div>

            <Field label="AI mode">
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                value={settings.ai_mode || "rule_based"}
                onChange={(e) => updateField("ai_mode", e.target.value as any)}
              >
                <option value="rule_based">Rule-based</option>
                <option disabled value="ml_logreg">ML model v1 – Logistic Regression</option>
                <option disabled value="ml_rf">ML model v2 – Random Forest</option>
              </select>
            </Field>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-gray-700">
                  AI confidence threshold
                </div>
                <span className="text-xs font-semibold text-slate-900 px-2 py-1 rounded-full border border-slate-200 bg-slate-50">
                  {confidence.toFixed(2)}
                </span>
              </div>

              <input
                className="w-full"
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={confidence}
                onChange={(e) =>
                  updateField("ai_confidence_threshold", Number(e.target.value))
                }
              />
              <p className="text-xs text-slate-500 leading-relaxed">
                Higher thresholds reduce false positives but may miss borderline
                cases. Useful for discussing safety trade-offs.
              </p>
            </div>

            <Field label="Explanation level">
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                value={settings.ai_explanation_level || "standard"}
                onChange={(e) =>
                  updateField("ai_explanation_level", e.target.value as any)
                }
              >
                <option value="minimal">Minimal</option>
                <option value="standard">Standard</option>
                <option value="detailed">Detailed</option>
              </select>
            </Field>
          </section>

          {/* TRAINING CONFIG */}
          <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Training configuration
              </h2>
              <span className="text-[11px] text-slate-500">Education mode</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <ToggleRow
                label="Enable leaderboard"
                checked={!!settings.training_leaderboard_enabled}
                onChange={(v) => updateField("training_leaderboard_enabled", v)}
              />
              <ToggleRow
                label="Include confidence scoring"
                checked={!!settings.training_confidence_scoring}
                onChange={(v) => updateField("training_confidence_scoring", v)}
              />
            </div>

            <Field label="Case pack">
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                value={settings.training_case_pack || "mixed"}
                onChange={(e) =>
                  updateField("training_case_pack", e.target.value)
                }
              >
                <option value="mixed">Mixed</option>
                <option value="respiratory">Respiratory focus</option>
                <option value="elderly">Elderly</option>
              </select>
            </Field>
          </section>

          {/* DATA & PRIVACY */}
          <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Data & privacy
              </h2>
              <span className="text-[11px] text-slate-500">Governance</span>
            </div>

            <Field label="Training data retention (days)">
              <input
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                type="number"
                value={settings.retention_days ?? 30}
                onChange={(e) =>
                  updateField("retention_days", Number(e.target.value))
                }
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-3">
              <ToggleRow
                label="Strip names before analytics"
                checked={!!settings.anonymise_names}
                onChange={(v) => updateField("anonymise_names", v)}
              />
              <ToggleRow
                label="Store only age bands (20–29, 30–39)"
                checked={!!settings.age_band_only}
                onChange={(v) => updateField("age_band_only", v)}
              />
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              These controls support responsible AI claims (data minimisation,
              privacy by design, and safe use boundaries).
            </p>
          </section>
        </div>

        {/* Save bar */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 flex items-center justify-between flex-wrap gap-3">
          <div className="text-sm text-slate-700">
            <span className="font-semibold text-slate-900">Tip:</span> Save after
            adjusting AI mode/threshold to keep evaluation results consistent.
          </div>

          <div className="flex items-center gap-3">
            <button
              disabled={saving}
              onClick={save}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save settings"}
            </button>

            {saved && !error && (
              <span className="text-sm text-green-700 font-semibold">Saved ✓</span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

// --------------------------------------------------------
// Small UI helpers (Tailwind only)
// --------------------------------------------------------
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-gray-600">{label}</label>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="text-sm text-slate-800">{label}</span>
      <input
        type="checkbox"
        className="h-4 w-4"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
