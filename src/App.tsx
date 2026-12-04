import { useCallback, useEffect, useState } from "react";
import { AppShell } from "./components/AppShell";
import { ChatView } from "./components/ChatView";
import { CodeLabView } from "./components/CodeLabView";
import { HomeView } from "./components/HomeView";
import { LearningView } from "./components/LearningView";
import { WeatherView } from "./components/WeatherView";
import { XoxView } from "./components/XoxView";
import {
  loadLocal,
  saveLocal,
  type PageId,
  type ThemeMode,
} from "./lib/storage";

const VALID_PAGES: ReadonlySet<string> = new Set([
  "home",
  "chat",
  "learn",
  "weather",
  "games",
  "code",
]);

function readPageFromHash(): PageId {
  const hash = window.location.hash.replace(/^#/, "");
  return VALID_PAGES.has(hash) ? (hash as PageId) : "home";
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => readPageFromHash());
  const [theme, setTheme] = useState<ThemeMode>(() =>
    loadLocal<ThemeMode>("theme", "dark") === "light" ? "light" : "dark",
  );
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    saveLocal("theme", theme);
  }, [theme]);

  useEffect(() => {
    function handleHashChange() {
      setActivePage(readPageFromHash());
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const handleNavigate = useCallback((page: PageId) => {
    setActivePage(page);
    if (window.location.hash !== `#${page}`) {
      window.location.hash = page;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleDataCleared = useCallback(() => {
    setTheme("dark");
    setDataVersion((v) => v + 1);
  }, []);

  return (
    <AppShell
      activePage={activePage}
      onNavigate={handleNavigate}
      theme={theme}
      onToggleTheme={handleToggleTheme}
    >
      <div key={dataVersion}>
        {activePage === "home" && (
          <HomeView
            onNavigate={handleNavigate}
            onDataCleared={handleDataCleared}
          />
        )}
        {activePage === "chat" && <ChatView onNavigate={handleNavigate} />}
        {activePage === "learn" && <LearningView />}
        {activePage === "weather" && <WeatherView />}
        {activePage === "games" && <XoxView />}
        {activePage === "code" && <CodeLabView />}
      </div>
    </AppShell>
  );
}
