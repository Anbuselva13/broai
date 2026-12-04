import { useState } from "react";
import {
  AlertCircle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Loader2,
  Search,
  Sun,
  Wind,
} from "lucide-react";
import { loadLocal, saveLocal, type WeatherRecord } from "../lib/storage";

const WEATHER_LABELS: Record<number, string> = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Showers",
  81: "Showers",
  82: "Heavy showers",
  95: "Thunderstorm",
  96: "Thunderstorm, hail",
  99: "Thunderstorm, hail",
};

const QUICK_CITIES = ["Chennai", "London", "Tokyo", "New York"];

function getWeatherIcon(code: number) {
  if (code === 0 || code === 1) return Sun;
  if (code === 2) return CloudSun;
  if (code === 3) return Cloud;
  if (code === 45 || code === 48) return CloudFog;
  if (code >= 51 && code <= 55) return CloudDrizzle;
  if ((code >= 61 && code <= 65) || (code >= 80 && code <= 82)) return CloudRain;
  if (code >= 71 && code <= 75) return CloudSnow;
  if (code >= 95) return CloudLightning;
  return Cloud;
}

function formatTemp(celsius: number, unit: "C" | "F"): string {
  const val = unit === "C" ? celsius : (celsius * 9) / 5 + 32;
  return `${Math.round(val)}°${unit}`;
}

export function WeatherView() {
  const [cityInput, setCityInput] = useState("");
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [record, setRecord] = useState<WeatherRecord | null>(() =>
    loadLocal<WeatherRecord | null>("wx", null),
  );
  const [sourceStatus, setSourceStatus] = useState<string>(() =>
    loadLocal<WeatherRecord | null>("wx", null) ? "Cached" : "",
  );

  async function lookupCity(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setErrorMsg("");

    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(trimmed)}`,
      );
      if (!geoRes.ok) throw new Error("HTTP");
      const geoData = (await geoRes.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
        }>;
      };
      if (!geoData.results || geoData.results.length === 0) {
        setErrorMsg("City not found. Check the spelling and try again.");
        setLoading(false);
        return;
      }

      const place = geoData.results[0];
      const forecastRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`,
      );
      if (!forecastRes.ok) throw new Error("HTTP");
      const weatherData = (await forecastRes.json()) as {
        current: WeatherRecord["current"];
        daily: WeatherRecord["daily"];
      };

      const nextRecord: WeatherRecord = {
        place: [place.name, place.admin1, place.country]
          .filter(Boolean)
          .join(", "),
        current: weatherData.current,
        daily: weatherData.daily,
        fetched: Date.now(),
      };

      saveLocal("wx", nextRecord);
      setRecord(nextRecord);
      setSourceStatus("Live");
      setCityInput(place.name);
    } catch {
      const cached = loadLocal<WeatherRecord | null>("wx", null);
      if (cached) {
        setRecord(cached);
        setSourceStatus("Cached (live data unavailable)");
        setErrorMsg(
          "Could not reach Open-Meteo right now. Showing your last saved weather forecast below.",
        );
      } else {
        setErrorMsg(
          "Weather is unavailable right now. Check your internet connection and try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookupCity(cityInput);
  }

  const CurrentIcon = record
    ? getWeatherIcon(record.current.weather_code)
    : CloudSun;

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
            BRO WEATHER
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Requires internet · Powered by Open-Meteo (no API key needed) ·
            Last result cached offline
          </p>
        </div>

        {/* Unit Toggle */}
        <div
          role="group"
          aria-label="Temperature unit"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] self-start sm:self-auto"
        >
          {(["C", "F"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                unit === u
                  ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              °{u}
            </button>
          ))}
        </div>
      </header>

      {/* Search Card */}
      <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-5">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              required
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              aria-label="City name"
              placeholder="Search a city, e.g. Chennai"
              className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] pl-10 pr-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--gold)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !cityInput.trim()}
            className="btn-gold inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Searching…</span>
              </>
            ) : (
              <span>Search</span>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>Quick search:</span>
          {QUICK_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              disabled={loading}
              onClick={() => {
                setCityInput(city);
                void lookupCity(city);
              }}
              className="px-2.5 py-1 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--gold)] text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
            >
              {city}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)] text-sm text-[var(--danger)]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!record && !loading && !errorMsg && (
          <p className="text-sm text-[var(--text-muted)] pt-2">
            Search for a city above to view current conditions and a 5-day
            forecast.
          </p>
        )}

        {record && (
          <div className="pt-5 border-t border-[var(--border-subtle)] space-y-6">
            {/* City + Current Conditions */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                  {record.place}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {sourceStatus} · Source: Open-Meteo · Updated{" "}
                  {new Date(record.fetched).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <CurrentIcon
                  className="w-9 h-9 text-[var(--gold)] shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-3xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                    {formatTemp(record.current.temperature_2m, unit)}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {WEATHER_LABELS[record.current.weather_code] || "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-3">
                <CurrentIcon className="w-4 h-4 text-[var(--gold)] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Condition</div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {WEATHER_LABELS[record.current.weather_code] || "—"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Droplets className="w-4 h-4 text-[var(--gold)] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Humidity</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                    {record.current.relative_humidity_2m}%
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Wind className="w-4 h-4 text-[var(--gold)] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Wind speed</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                    {record.current.wind_speed_10m} km/h
                  </div>
                </div>
              </div>
            </div>

            {/* 5-Day Forecast */}
            <div className="pt-5 border-t border-[var(--border-subtle)] space-y-3">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                5-Day Forecast
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {record.daily.time.slice(1, 6).map((dayIso, idx) => {
                  const i = idx + 1;
                  const code = record.daily.weather_code[i];
                  const DayIcon = getWeatherIcon(code);
                  const dateLabel = new Date(`${dayIso}T00:00:00`).toLocaleDateString(
                    undefined,
                    { weekday: "short", day: "numeric" },
                  );
                  return (
                    <div
                      key={dayIso}
                      className="p-3.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          {dateLabel}
                        </span>
                        <DayIcon
                          className="w-4 h-4 text-[var(--gold)] shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                        {formatTemp(record.daily.temperature_2m_min[i], unit)} –{" "}
                        {formatTemp(record.daily.temperature_2m_max[i], unit)}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {WEATHER_LABELS[code] || "—"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      <p className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-5 py-4 text-sm text-[var(--text-muted)]">
        Air quality, weather alerts, radar maps, and historical charts from{" "}
        <code className="font-mono text-xs">Bro_Weather_Upgraded.html</code> are
        not included in this first version because that file was not attached.
      </p>
    </div>
  );
}
