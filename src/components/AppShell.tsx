import type { ReactNode } from "react";
import {
  BookOpen,
  CloudSun,
  Code2,
  Gamepad2,
  Home,
  MessageSquare,
  Moon,
  Sun,
} from "lucide-react";
import { CrownLogo } from "./CrownLogo";
import type { PageId, ThemeMode } from "../lib/storage";

interface NavItem {
  id: PageId;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", mobileLabel: "Home", icon: Home },
  { id: "chat", label: "BRO AI", mobileLabel: "BRO AI", icon: MessageSquare },
  { id: "learn", label: "Learning", mobileLabel: "Learn", icon: BookOpen },
  { id: "weather", label: "Weather", mobileLabel: "Weather", icon: CloudSun },
  { id: "games", label: "XOX", mobileLabel: "XOX", icon: Gamepad2 },
  { id: "code", label: "Code Lab", mobileLabel: "Code", icon: Code2 },
];

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  children: ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-full flex flex-col md:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:flex-col md:w-60 md:shrink-0 md:sticky md:top-0 md:h-screen bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] px-3 py-5"
      >
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex items-center gap-3 px-2.5 pb-6 mb-2 border-b border-[var(--border-subtle)] text-left cursor-pointer group"
        >
          <CrownLogo className="w-8 h-8 shrink-0 transition-transform duration-150 group-hover:scale-105" />
          <span className="font-display text-xl font-semibold tracking-wide text-[var(--text-primary)] whitespace-nowrap">
            BRO AI
          </span>
        </button>

        <nav className="flex flex-col gap-1 flex-1" aria-label="Workspace sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 h-13 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <CrownLogo className="w-7 h-7 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-wide whitespace-nowrap">
            BRO AI
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="flex items-center justify-center w-10 h-10 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 pt-6 pb-24 sm:px-8 md:px-10 md:py-10">
        <div className="max-w-5xl mx-auto">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-1 py-1.5"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] py-1 px-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "text-[var(--gold)] bg-[var(--gold-soft)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
