import { Fragment, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

interface ChatMessageBodyProps {
  text: string;
}

const SAFE_HTML_TAG_REGEX =
  /<\/?(?:p|br|b|strong|i|em|u|ul|ol|li|h1|h2|h3|h4|code|pre|blockquote|hr|a)\b[^>]*>/i;

const BLOCKED_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SVG",
  "MATH",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "META",
  "LINK",
  "BASE",
  "IMG",
  "VIDEO",
  "AUDIO",
]);

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard may be restricted
    }
  }

  return (
    <div className="my-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
        <span className="font-mono">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[var(--gold)] hover:underline cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" aria-hidden="true" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)] m-0">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\[[^\]\n]+\]\(([^)\s]+)\)|\*[^*\n]+\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[0.85em] text-[var(--gold)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]\n]+)\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--gold)] underline underline-offset-2 hover:opacity-85"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function renderSafeHtmlNode(node: ChildNode, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    const content = node.textContent || "";
    if (!content) return null;
    return <Fragment key={key}>{renderInlineMarkdown(content, key)}</Fragment>;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toUpperCase();

  if (BLOCKED_TAGS.has(tag)) {
    return null;
  }

  if (tag === "BR") {
    return <br key={key} />;
  }

  if (tag === "HR") {
    return <hr key={key} className="my-3 border-[var(--border-subtle)]" />;
  }

  if (tag === "PRE") {
    const codeText = (el.textContent || "").replace(/^\n+|\n+$/g, "");
    return <CodeBlock key={key} language="" code={codeText} />;
  }

  const children = Array.from(el.childNodes)
    .map((child, i) => renderSafeHtmlNode(child, `${key}-${i}`))
    .filter((child) => child !== null);

  switch (tag) {
    case "H1":
      return (
        <h3 key={key} className="text-lg font-semibold text-[var(--text-primary)] mt-3 mb-1.5">
          {children}
        </h3>
      );
    case "H2":
      return (
        <h4 key={key} className="text-base font-semibold text-[var(--text-primary)] mt-3 mb-1.5">
          {children}
        </h4>
      );
    case "H3":
    case "H4":
      return (
        <h5 key={key} className="text-sm font-semibold text-[var(--gold)] mt-2.5 mb-1">
          {children}
        </h5>
      );
    case "P":
      return (
        <p key={key} className="my-1.5 leading-relaxed">
          {children}
        </p>
      );
    case "STRONG":
    case "B":
      return (
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {children}
        </strong>
      );
    case "EM":
    case "I":
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case "U":
      return (
        <span key={key} className="underline underline-offset-2">
          {children}
        </span>
      );
    case "CODE":
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[0.85em] text-[var(--gold)]"
        >
          {el.textContent}
        </code>
      );
    case "UL":
      return (
        <ul key={key} className="my-2 pl-5 list-disc space-y-1">
          {children}
        </ul>
      );
    case "OL":
      return (
        <ol key={key} className="my-2 pl-5 list-decimal space-y-1">
          {children}
        </ol>
      );
    case "LI":
      return (
        <li key={key} className="leading-relaxed">
          {children}
        </li>
      );
    case "BLOCKQUOTE":
      return (
        <blockquote
          key={key}
          className="my-2 px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
        >
          {children}
        </blockquote>
      );
    case "A": {
      const href = el.getAttribute("href") || "";
      if (isSafeHttpUrl(href)) {
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--gold)] underline underline-offset-2 hover:opacity-85"
          >
            {children}
          </a>
        );
      }
      return <Fragment key={key}>{children}</Fragment>;
    }
    default:
      return <Fragment key={key}>{children}</Fragment>;
  }
}

function renderSafeHtmlSegment(segment: string, keyPrefix: string): ReactNode {
  if (typeof DOMParser === "undefined") {
    return <p className="whitespace-pre-wrap">{segment}</p>;
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(segment, "text/html");
  return (
    <div className="space-y-1.5">
      {Array.from(doc.body.childNodes).map((node, idx) =>
        renderSafeHtmlNode(node, `${keyPrefix}-html-${idx}`),
      )}
    </div>
  );
}

function renderMarkdownSegment(segment: string, keyPrefix: string): ReactNode {
  const lines = segment.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`${keyPrefix}-hr-${i}`} className="my-3 border-[var(--border-subtle)]" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInlineMarkdown(headingMatch[2], `${keyPrefix}-h-${i}`);
      const cls =
        level === 1
          ? "text-lg font-semibold text-[var(--text-primary)] mt-3 mb-1"
          : level === 2
            ? "text-base font-semibold text-[var(--text-primary)] mt-3 mb-1"
            : "text-sm font-semibold text-[var(--gold)] mt-2.5 mb-1";
      blocks.push(
        <div key={`${keyPrefix}-h-${i}`} className={cls}>
          {content}
        </div>,
      );
      i += 1;
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, "");
        items.push(
          <li key={`${keyPrefix}-uli-${i}`} className="leading-relaxed">
            {renderInlineMarkdown(itemText, `${keyPrefix}-uli-${i}`)}
          </li>,
        );
        i += 1;
      }
      blocks.push(
        <ul key={`${keyPrefix}-ul-${start}`} className="my-1.5 pl-5 list-disc space-y-1">
          {items}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, "");
        items.push(
          <li key={`${keyPrefix}-oli-${i}`} className="leading-relaxed">
            {renderInlineMarkdown(itemText, `${keyPrefix}-oli-${i}`)}
          </li>,
        );
        i += 1;
      }
      blocks.push(
        <ol key={`${keyPrefix}-ol-${start}`} className="my-1.5 pl-5 list-decimal space-y-1">
          {items}
        </ol>,
      );
      continue;
    }

    // Paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }

    blocks.push(
      <p key={`${keyPrefix}-p-${start}`} className="my-1.5 leading-relaxed">
        {paraLines.map((pl, idx) => (
          <Fragment key={`${keyPrefix}-pl-${start}-${idx}`}>
            {idx > 0 && <br />}
            {renderInlineMarkdown(pl, `${keyPrefix}-pl-${start}-${idx}`)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}

export function ChatMessageBody({ text }: ChatMessageBodyProps) {
  const parts: Array<{ type: "code" | "text"; lang?: string; content: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: text.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "code",
      lang: match[1] || "",
      content: match[2].replace(/\n$/, ""),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", content: text.slice(lastIndex) });
  }

  if (parts.length === 0) {
    return <p className="leading-relaxed">{text}</p>;
  }

  return (
    <div className="space-y-1">
      {parts.map((part, idx) => {
        if (part.type === "code") {
          return (
            <CodeBlock
              key={`code-${idx}`}
              language={part.lang || ""}
              code={part.content}
            />
          );
        }
        const trimmed = part.content.trim();
        if (!trimmed) return null;
        if (SAFE_HTML_TAG_REGEX.test(part.content)) {
          return (
            <Fragment key={`seg-${idx}`}>
              {renderSafeHtmlSegment(part.content, `seg-${idx}`)}
            </Fragment>
          );
        }
        return (
          <Fragment key={`seg-${idx}`}>
            {renderMarkdownSegment(part.content, `seg-${idx}`)}
          </Fragment>
        );
      })}
    </div>
  );
}
