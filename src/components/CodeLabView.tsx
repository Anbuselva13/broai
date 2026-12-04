import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import { loadLocal, saveLocal, type CodeProject } from "../lib/storage";

const DEFAULT_PROJECT: CodeProject = {
  h: `<main class="card">
  <h1>Hello, BRO</h1>
  <p id="status">Edit the HTML, CSS, or JavaScript and click Run.</p>
  <button id="countBtn" type="button">Clicked 0 times</button>
</main>`,
  c: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #0f0d0a;
  color: #f4edd9;
}
.card {
  text-align: center;
  padding: 2rem;
  border: 1px solid #3c3320;
  border-radius: 12px;
  background: #17140f;
}
button {
  margin-top: 0.75rem;
  padding: 0.6rem 1.25rem;
  border: 0;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  background: #d4af37;
  color: #181305;
}`,
  j: `let count = 0;
const btn = document.getElementById("countBtn");
const status = document.getElementById("status");
btn.addEventListener("click", () => {
  count += 1;
  btn.textContent = "Clicked " + count + (count === 1 ? " time" : " times");
  status.textContent = "Preview is running live inside the sandbox.";
});`,
};

function buildPreviewDoc(project: CodeProject, includeErrorHook: boolean): string {
  const safeJs = project.j.replace(/<\/script>/gi, "<\\/script>");
  const errorHook = includeErrorHook
    ? `<script>window.onerror=function(m,s,l){parent.postMessage({broCodeLab:1,msg:String(m)+" (line "+l+")"},"*")};</script>`
    : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BRO Code Lab Project</title>
<style>
${project.c}
</style>
</head>
<body>
${project.h}
${errorHook}
<script>
${safeJs}
</script>
</body>
</html>`;
}

export function CodeLabView() {
  const [project, setProject] = useState<CodeProject>(() =>
    loadLocal<CodeProject>("code", DEFAULT_PROJECT),
  );
  const [srcDoc, setSrcDoc] = useState<string>(() =>
    buildPreviewDoc(loadLocal<CodeProject>("code", DEFAULT_PROJECT), true),
  );
  const [runtimeError, setRuntimeError] = useState<string>("");
  const [mobilePreview, setMobilePreview] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"h" | "c" | "j">("h");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (
        iframeRef.current &&
        event.source === iframeRef.current.contentWindow &&
        event.data &&
        typeof event.data === "object" &&
        (event.data as { broCodeLab?: number }).broCodeLab === 1
      ) {
        const msg = (event.data as { msg?: unknown }).msg;
        if (typeof msg === "string") {
          setRuntimeError(`Runtime error: ${msg}`);
        }
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function runProject(nextProject: CodeProject = project) {
    saveLocal("code", nextProject);
    setRuntimeError("");
    setSrcDoc(buildPreviewDoc(nextProject, true));
  }

  function handleReset() {
    setProject(DEFAULT_PROJECT);
    runProject(DEFAULT_PROJECT);
  }

  function handleDownload() {
    saveLocal("code", project);
    const html = buildPreviewDoc(project, false);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "bro-project.html";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function updateField(field: keyof CodeProject, value: string) {
    setProject((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
            BRO CODE LAB
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Works offline · Edit HTML, CSS, and JavaScript, preview safely, and
            download a single HTML file
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runProject()}
            className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Run</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download HTML</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* Mobile Editor Tabs */}
      <div
        role="tablist"
        aria-label="Code files"
        className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
      >
        {(
          [
            { key: "h", label: "HTML" },
            { key: "c", label: "CSS" },
            { key: "j", label: "JavaScript" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`py-2 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.key
                ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Three-Pane Code Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(
          [
            { key: "h", label: "HTML" },
            { key: "c", label: "CSS" },
            { key: "j", label: "JavaScript" },
          ] as const
        ).map((pane) => (
          <label
            key={pane.key}
            className={`${
              activeTab === pane.key ? "block" : "hidden"
            } lg:block rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2`}
          >
            <span className="block text-xs font-semibold text-[var(--gold)]">
              {pane.label}
            </span>
            <textarea
              value={project[pane.key]}
              onChange={(e) => updateField(pane.key, e.target.value)}
              spellCheck={false}
              rows={9}
              className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)] resize-y focus:border-[var(--gold)] focus:outline-none"
            />
          </label>
        ))}
      </div>

      {/* Runtime Error Alert */}
      {runtimeError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)] text-sm text-[var(--danger)] font-mono"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{runtimeError}</span>
        </div>
      )}

      {/* Sandboxed Preview Frame */}
      <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Live Preview
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Runs inside a sandboxed iframe with no access to BRO AI&apos;s
              stored data.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMobilePreview((m) => !m)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors whitespace-nowrap cursor-pointer"
          >
            {mobilePreview ? (
              <>
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Desktop width</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mobile preview (375px)</span>
              </>
            )}
          </button>
        </div>

        <div
          className="mx-auto rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-white"
          style={{ width: mobilePreview ? "375px" : "100%", maxWidth: "100%" }}
        >
          <iframe
            ref={iframeRef}
            title="Code Lab live preview"
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="w-full h-[360px] border-0 block"
          />
        </div>
      </section>
    </div>
  );
}
