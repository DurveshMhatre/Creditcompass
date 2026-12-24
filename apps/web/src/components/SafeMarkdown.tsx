/**
 * XSS-safe minimalist markdown renderer for Credit Academy articles.
 * Renders headings (##), bullet lists (-), and paragraphs as pure React elements.
 * Never uses dangerouslySetInnerHTML.
 */
export function SafeMarkdown({ content }: { content: string }) {
  const blocks = content
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-md font-body text-body-md text-on-surface max-w-prose">
      {blocks.map((block, idx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const first = lines[0] ?? '';

        if (first.startsWith('## ')) {
          const rest = lines.slice(1);
          return (
            <div key={idx} className="flex flex-col gap-xs">
              <h2 className="font-title text-title-md text-primary mt-xs">
                {first.slice(3)}
              </h2>
              {rest.length > 0 && rest.every((l) => l.startsWith('- ')) ? (
                <ul className="list-disc pl-lg flex flex-col gap-xs text-on-surface-variant">
                  {rest.map((item, i) => (
                    <li key={i}>{item.slice(2)}</li>
                  ))}
                </ul>
              ) : rest.length > 0 ? (
                <p className="text-on-surface-variant leading-relaxed">{rest.join(' ')}</p>
              ) : null}
            </div>
          );
        }

        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={idx} className="list-disc pl-lg flex flex-col gap-xs text-on-surface-variant">
              {lines.map((item, i) => (
                <li key={i}>{item.slice(2)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={idx} className="text-on-surface-variant leading-relaxed">
            {lines.join(' ')}
          </p>
        );
      })}
    </div>
  );
}
