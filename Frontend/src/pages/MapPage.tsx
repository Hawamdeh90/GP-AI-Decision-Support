// src/pages/MapPage.tsx
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Tooltip,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useLocation } from "react-router-dom";
import { api } from "../api";
import { MapCase, MapCasesResponse } from "../components/types/diagnosis";
import L from "leaflet";
import "leaflet.heat";

// ------------- Small helper: focus map on a point ----------------
function FocusOnPoint({ center }: { center: [number, number] }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setView(center, 13, { animate: true }); // zoom in a bit
  }, [map, center]);

  return null;
}

// ------------- Heatmap Layer wrapper ----------------
interface HeatmapProps {
  points: [number, number, number][];
}

function HeatmapLayer({ points }: HeatmapProps) {
  const map = useMap();

  useEffect(() => {
    if (!map || points.length === 0) return;

    const heat = (L as any).heatLayer(points, {
      radius: 25,
      blur: 15,
      maxZoom: 17,
    });

    heat.addTo(map);

    return () => {
      map.removeLayer(heat);
    };
  }, [map, points]);

  return null;
}

// ------------- Helpers for colouring markers ----------------
type ColourSet = { stroke: string; fill: string };

function getColoursForDiagnosis(
  diagnosis: string,
  isFocused: boolean
): ColourSet {
  if (isFocused) {
    // Highlighted postcode marker
    return { stroke: "#b91c1c", fill: "#f97316" }; // red / orange
  }

  const d = diagnosis.toLowerCase();

  // Respiratory group
  if (
    d.includes("influenza") ||
    d.includes("pneumonia") ||
    d.includes("covid") ||
    d.includes("bronchitis") ||
    d.includes("common cold") ||
    d.includes("sinusitis") ||
    d.includes("asthma")
  ) {
    return { stroke: "#1d4ed8", fill: "#3b82f6" }; // blue
  }

  // Urinary / renal
  if (d.includes("uti") || d.includes("pyelonephritis") || d.includes("kidney")) {
    return { stroke: "#0f766e", fill: "#14b8a6" }; // teal
  }

  // Gastrointestinal
  if (d.includes("gastroenteritis") || d.includes("appendicitis")) {
    return { stroke: "#92400e", fill: "#f97316" }; // orange / brown
  }

  // Metabolic / cardiovascular
  if (d.includes("diabetes") || d.includes("hypertension")) {
    return { stroke: "#6b21a8", fill: "#a855f7" }; // purple
  }

  // Red-flag / sepsis
  if (d.includes("sepsis")) {
    return { stroke: "#b91c1c", fill: "#ef4444" }; // red
  }

  // Default
  return { stroke: "#374151", fill: "#6b7280" }; // grey
}

// ------------- Main page ----------------
export default function MapPage() {
  const [cases, setCases] = useState<MapCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [focusCenter, setFocusCenter] = useState<[number, number] | null>(null);
  const [focusFound, setFocusFound] = useState<boolean | null>(null);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string>("ALL");

  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const focusPostcodeRaw = searchParams.get("postcode");
  const focusPostcode =
    focusPostcodeRaw && focusPostcodeRaw.trim()
      ? focusPostcodeRaw.trim().toUpperCase()
      : null;

  // Load cases from backend
  useEffect(() => {
    setLoading(true);
    api
      .getMapCases()
      .then((res: MapCasesResponse) => {
        if (res && res.success && Array.isArray(res.cases)) {
          setCases(res.cases);
          setError(null);
        } else {
          setError("Unexpected response from /map/cases");
        }
      })
      .catch((err: any) => setError(err.message || "Failed to load map data"))
      .finally(() => setLoading(false));
  }, []);

  // Default view: Cardiff
  const defaultCenter: [number, number] = [51.4816, -3.1791];

  // Diagnosis options present in the dataset
  const diagnosisOptions = useMemo(() => {
    const set = new Set<string>();
    cases.forEach((c) => set.add(c.diagnosis));
    return Array.from(set).sort();
  }, [cases]);

  // Summary stats
  const totalCases = useMemo(
    () => cases.reduce((sum, c) => sum + c.count, 0),
    [cases]
  );

  const diagnosisCounts = useMemo(() => {
    const map = new Map<string, number>();
    cases.forEach((c) => {
      map.set(c.diagnosis, (map.get(c.diagnosis) || 0) + c.count);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [cases]);

  // Apply diagnosis filter
  const filteredCases = useMemo(
    () =>
      selectedDiagnosis === "ALL"
        ? cases
        : cases.filter((c) => c.diagnosis === selectedDiagnosis),
    [cases, selectedDiagnosis]
  );

  const heatPoints: [number, number, number][] = useMemo(
    () =>
      filteredCases.map(
        (c) =>
          [c.lat, c.lng, Math.max(0.2, c.count / 5)] as [
            number,
            number,
            number
          ]
      ),
    [filteredCases]
  );

  // When we have cases + postcode param, try to focus on that postcode prefix
  useEffect(() => {
    if (!focusPostcode || cases.length === 0) {
      setFocusCenter(null);
      setFocusFound(null);
      return;
    }

    const match = cases.find((c) => {
      const pc = ((c as any).postcode || "")
        .toString()
        .toUpperCase()
        .trim();
      return pc === focusPostcode || pc === focusPostcode.replace(" ", "");
    });

    if (match) {
      setFocusCenter([match.lat, match.lng]);
      setFocusFound(true);
    } else {
      setFocusCenter(null);
      setFocusFound(false);
    }
  }, [cases, focusPostcode]);

  // Flags for no data
  const noCasesOverall = !loading && !error && cases.length === 0;
  const noCasesForFilter =
    !loading && !error && cases.length > 0 && filteredCases.length === 0;

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-semibold mb-1">Illustrative Disease Heatmap</h1>
      <p className="text-sm text-gray-600 mb-2">
        Fictional case labels are aggregated at approximate postcode-area centroids. Explore the demonstration distribution with markers and heatmap; this is not real disease surveillance.
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="inline-flex items-center gap-1">
          <input
            type="checkbox"
            checked={showMarkers}
            onChange={(e) => setShowMarkers(e.target.checked)}
          />
          Show markers
        </label>
        <label className="inline-flex items-center gap-1">
          <input
            type="checkbox"
            checked={showHeatmap}
            onChange={(e) => setShowHeatmap(e.target.checked)}
          />
          Show heatmap
        </label>

        {/* Diagnosis filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-600">Filter by diagnosis:</span>
          <select
            className="border border-gray-300 rounded px-2 py-1 text-xs"
            value={selectedDiagnosis}
            onChange={(e) => setSelectedDiagnosis(e.target.value)}
          >
            <option value="ALL">All diagnoses</option>
            {diagnosisOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <span className="text-gray-500 text-xs">
          Each marker / hotspot represents aggregated cases at an approximate
          postcode centre.
        </span>
      </div>

      {/* Extra info when coming from Patients page */}
      {focusPostcode && (
        <div className="text-xs text-sky-800">
          Focusing on postcode <strong>{focusPostcode}</strong>.{" "}
          {focusFound === false && (
            <span className="text-gray-500">
              No recorded cases yet for this postcode in the current dataset.
            </span>
          )}
        </div>
      )}

      {/* No-data message */}
      {noCasesOverall && (
        <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded px-3 py-2">
          No disease cases have been logged to the map yet. Create a few
          patients with UK postcodes and run Training Mode diagnoses to
          populate this view.
        </div>
      )}

      {noCasesForFilter && (
        <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded px-3 py-2">
          No cases match the selected diagnosis filter. Try choosing &quot;All
          diagnoses&quot; or a different diagnosis.
        </div>
      )}

      {/* Map */}
      <div
        className="border rounded-lg overflow-hidden shadow-sm"
        style={{ height: 500 }}
      >
        {loading && (
          <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
            Loading map data…
          </div>
        )}

        {!loading && error && (
          <div className="w-full h-full flex items-center justify-center text-sm text-red-600">
            {error}
          </div>
        )}

        {!loading && !error && (
          <MapContainer
            center={focusCenter || defaultCenter}
            zoom={11}
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Auto-focus on a particular postcode if we have it */}
            {focusCenter && <FocusOnPoint center={focusCenter} />}

            {/* Heatmap */}
            {showHeatmap && heatPoints.length > 0 && (
              <HeatmapLayer points={heatPoints} />
            )}

            {/* Markers */}
            {showMarkers &&
              filteredCases.map((c, idx) => {
                const pc = ((c as any).postcode || "")
                  .toString()
                  .toUpperCase()
                  .trim();
                const isFocused =
                  focusPostcode && pc && pc === focusPostcode && focusFound;

                const colours = getColoursForDiagnosis(
                  c.diagnosis,
                  Boolean(isFocused)
                );

                return (
                  <CircleMarker
                    key={`${c.diagnosis}-${idx}-${pc || "nopc"}`}
                    center={[c.lat, c.lng]}
                    radius={6 + Math.min(c.count, 10)} // bigger circle for more cases
                    pathOptions={{
                      color: colours.stroke,
                      fillColor: colours.fill,
                      fillOpacity: isFocused ? 0.95 : 0.75,
                    }}
                  >
                    <Tooltip
                      direction="top"
                      offset={[0, -4]}
                      opacity={0.9}
                      sticky
                    >
                      <div className="text-xs">
                        <div className="font-semibold">{c.diagnosis}</div>
                        <div>{c.count} case(s)</div>
                        {pc && (
                          <div className="text-[10px]">
                            Postcode area: {pc}
                          </div>
                        )}
                      </div>
                    </Tooltip>
                  </CircleMarker>
                );
              })}
          </MapContainer>
        )}
      </div>

      {/* Summary / legend */}
      <div className="flex flex-wrap gap-6 text-xs text-gray-700">
        <div>
          <div className="font-semibold">Summary</div>
          <div>Total map cases: {totalCases}</div>
          <div>Distinct postcode-area centroids: {new Set(cases.map(c => `${c.lat},${c.lng}`)).size}</div>
        </div>

        {diagnosisCounts.length > 0 && (
          <div>
            <div className="font-semibold">Top fictional labels on map</div>
            <ul>
              {diagnosisCounts.slice(0, 5).map(([name, count]) => (
                <li key={name}>
                  {name}: {count}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="text-gray-500">
          Note: all records are fictional; locations are approximate teaching centroids, not patient addresses or real prevalence.
        </div>
      </div>
    </div>
  );
}
