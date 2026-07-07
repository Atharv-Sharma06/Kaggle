import React from "react";

/** Minimal markdown renderer for AI answers (headings, bold, italic, lists, paragraphs). */

function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  // Split on **bold** and *italic* and `code`
  const re = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    if (token.startsWith("**")) {
      out.push(<strong key={`${keyBase}-${k++}`} className="font-semibold text-foreground">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      out.push(<code key={`${keyBase}-${k++}`} className="px-1 py-0.5 rounded bg-white/10 font-mono text-[0.85em]">{token.slice(1, -1)}</code>);
    } else {
      out.push(<em key={`${keyBase}-${k++}`}>{token.slice(1, -1)}</em>);
    }
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  let list: string[] = [];
  let key = 0;

  const flushList = () => {
    if (list.length === 0) return;
    blocks.push(
      <ul key={`ul-${key++}`} className="list-disc pl-5 space-y-1 my-2">
        {list.map((item, i) => (
          <li key={i}>{renderInline(item, `li-${key}-${i}`)}</li>
        ))}
      </ul>
    );
    list = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (/^[-*]\s+/.test(trimmed)) {
      list.push(trimmed.replace(/^[-*]\s+/, ""));
      continue;
    }
    flushList();
    if (trimmed === "") continue;
    const h = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const cls =
        level <= 2
          ? "text-base font-bold mt-3 mb-1"
          : "text-sm font-semibold mt-3 mb-1 text-accent";
      blocks.push(
        <div key={`h-${key++}`} className={cls}>
          {renderInline(h[2], `h-${key}`)}
        </div>
      );
      continue;
    }
    blocks.push(
      <p key={`p-${key++}`} className="my-1.5 leading-relaxed">
        {renderInline(trimmed, `p-${key}`)}
      </p>
    );
  }
  flushList();

  return <div className="text-sm text-foreground/90">{blocks}</div>;
}
