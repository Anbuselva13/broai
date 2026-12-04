export type PageId = "home" | "chat" | "learn" | "weather" | "games" | "code";
export type ThemeMode = "dark" | "light";

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  model?: string;
  fallbackFrom?: string[];
  error?: boolean;
  code?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
}

export interface WeatherRecord {
  place: string;
  fetched: number;
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
}

export interface CodeProject {
  h: string;
  c: string;
  j: string;
}

export interface XoxScore {
  x: number;
  o: number;
  draws: number;
}

const PREFIX = "bro.";

export function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function clearAllBroData(): void {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage restriction errors
  }
}
