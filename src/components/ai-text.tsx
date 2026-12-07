import type { CSSProperties, ReactNode } from "react";

/**
 * AI output frequently contains light markdown (**bold**, *em*, `code`, ###
 * headings, - bullets). Rendering it raw shows stray asterisks/hash marks, so
 * we normalize and render it as real formatting everywhere AI text is shown.
 */
export function cleanMd(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[•‣◦▪]/g, "-")
    .replace(/\*\*\*([^*]+)\*\*\*/g, "**$1**")
    .trim();
}

/** Inline markdown only: **bold**, *em*, _em_, `code`. */
export function InlineText({ text }: { text: string }) {
  const src = cleanMd(text);
  const re = /\*\*([^*]+)\*\*|(?<![\w*])\*([^*\n]+)\*(?![\w*])|_([^_\n]+)_|`([^`]+)`/g;
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) parts.push(src.slice(last, m.index));
    if (m[1] !== undefined) parts.push(<strong key={key++}>{m[1]}</strong>);
    else if (m[2] !== undefined) parts.push(<em key={key++}>{m[2]}</em>);
    else if (m[3] !== undefined) parts.push(<em key={key++}>{m[3]}</em>);
    else if (m[4] !== undefined)
      parts.push(
        <code key={key++} className="px-1 rounded" style={{ fontSize: "0.85em", background: "rgb(var(--brand-rgb) / 0.08)" }}>
          {m[4]}
        </code>
      );
    last = m.index + m[0].length;
  }
  if (last < src.length) parts.push(src.slice(last).replace(/\*\*/g, ""));
  return <>{parts}</>;
}

/**
 * Block-level renderer for multi-line AI text: turns markdown bullets/numbered
 * lists into real lists and each remaining line into a paragraph, applying
 * inline formatting within each. Use for notes, summaries, tutor/research
 * answers and lesson bodies.
 */
export function AiText({
  text,
  className,
  style,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
}) {
  const src = cleanMd(text);
  const lines = src.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let items: ReactNode[] = [];
  let listType: "ul" | "ol" | null = null;
  let key = 0;

  const flushList = () => {
    if (items.length === 0) return;
    blocks.push(
      listType === "ol" ? (
        <ol key={key++} className="mb-2 ps-4">
          {items}
        </ol>
      ) : (
        <ul key={key++} className="mb-2 ps-4">
          {items}
        </ul>
      )
    );
    items = [];
    listType = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushList();
      continue;
    }
    const bullet = line.match(/^[-]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet) {
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      items.push(
        <li key={key++}>
          <InlineText text={bullet[1]} />
        </li>
      );
    } else if (numbered) {
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      items.push(
        <li key={key++}>
          <InlineText text={numbered[1]} />
        </li>
      );
    } else {
      flushList();
      blocks.push(
        <p key={key++} className="mb-2">
          <InlineText text={line} />
        </p>
      );
    }
  }
  flushList();

  return (
    <div className={className} style={style}>
      {blocks}
    </div>
  );
}
