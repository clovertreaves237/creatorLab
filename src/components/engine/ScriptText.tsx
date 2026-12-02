/**
 * Renders a (possibly still streaming) script: each "[0:00 - 0:03] Section:" paragraph gets a
 * highlighted timing mark and bold label; other paragraphs render as plain text.
 */
export function ScriptText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  return (
    <div className="space-y-5 text-[15px] leading-7 text-ink">
      {text.split(/\n\s*\n/).map((para, idx) => {
        const match = para.match(/^\s*(\[[0-9:\s-]+\])\s*([^:\n]+)?:\s*([\s\S]*)$/);
        if (!match) {
          return (
            <p key={idx} className="whitespace-pre-wrap">
              {para}
            </p>
          );
        }
        const [, timing, label, body] = match;
        return (
          <div key={idx} className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hl-yellow text-xs tabular-nums font-bold py-0.5">{timing}</span>
              {label && <span className="text-sm font-bold">{label.trim()}</span>}
            </div>
            <p className="whitespace-pre-wrap">{body}</p>
          </div>
        );
      })}
      {streaming && <span className="sk-caret" aria-hidden="true" />}
    </div>
  );
}

/** Plain conversational text: paragraphs and "- " bullet lines. */
export function ChatText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const blocks = text.split(/\n\s*\n/);
  return (
    <div className="space-y-3 text-[15px] leading-7 text-ink">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.length > 1 && lines.every((l) => /^\s*[-•]\s+/.test(l) || !l.trim())) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.filter((l) => l.trim()).map((l, j) => (
                <li key={j}>{l.replace(/^\s*[-•]\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {block}
          </p>
        );
      })}
      {streaming && <span className="sk-caret" aria-hidden="true" />}
    </div>
  );
}
