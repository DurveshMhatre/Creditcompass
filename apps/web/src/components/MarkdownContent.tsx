import ReactMarkdown, { type Components } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

const markdownComponents: Components = {
  h1: ({ node: _node, ...props }) => (
    <h1 className="mb-xs mt-md font-title text-title-md text-primary first:mt-0" {...props} />
  ),
  h2: ({ node: _node, ...props }) => (
    <h2 className="mb-xs mt-md font-title text-title-md text-primary first:mt-0" {...props} />
  ),
  h3: ({ node: _node, ...props }) => (
    <h3 className="mb-xs mt-sm font-label text-label-lg font-semibold text-primary first:mt-0" {...props} />
  ),
  h4: ({ node: _node, ...props }) => (
    <h4 className="mb-xs mt-sm font-label text-label-lg font-semibold text-primary first:mt-0" {...props} />
  ),
  h5: ({ node: _node, ...props }) => (
    <h5 className="mb-xs mt-sm font-label text-label-md font-semibold text-primary first:mt-0" {...props} />
  ),
  h6: ({ node: _node, ...props }) => (
    <h6 className="mb-xs mt-sm font-label text-label-md font-semibold text-primary first:mt-0" {...props} />
  ),
  p: ({ node: _node, ...props }) => (
    <p className="my-xs font-body text-body-md leading-relaxed text-on-surface first:mt-0 last:mb-0" {...props} />
  ),
  strong: ({ node: _node, ...props }) => (
    <strong className="font-semibold text-on-surface" {...props} />
  ),
  em: ({ node: _node, ...props }) => <em className="italic" {...props} />,
  del: ({ node: _node, ...props }) => (
    <del className="text-on-surface-variant line-through" {...props} />
  ),
  ul: ({ node: _node, ...props }) => (
    <ul className="my-xs flex list-disc flex-col gap-xs pl-lg marker:text-secondary-text" {...props} />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol className="my-xs flex list-decimal flex-col gap-xs pl-lg marker:text-secondary-text" {...props} />
  ),
  li: ({ node: _node, ...props }) => (
    <li className="font-body text-body-md leading-relaxed text-on-surface [&>p]:my-0" {...props} />
  ),
  a: ({ node: _node, ...props }) => (
    <a
      className="break-words font-medium text-secondary-text underline decoration-secondary/40 underline-offset-2 hover:text-primary"
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    />
  ),
  blockquote: ({ node: _node, ...props }) => (
    <blockquote
      className="my-sm border-l-2 border-secondary pl-md font-body text-body-md italic text-on-surface-variant"
      {...props}
    />
  ),
  code: ({ node: _node, ...props }) => (
    <code
      className="rounded bg-surface-container-low px-1 py-0.5 font-mono text-[0.85em] text-on-surface"
      {...props}
    />
  ),
  pre: ({ node: _node, ...props }) => (
    <pre
      className="my-sm overflow-x-auto rounded-md border border-border bg-surface-container-low p-sm font-mono text-body-sm text-on-surface [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-body-sm"
      {...props}
    />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-sm w-full max-w-full overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[420px] border-collapse text-left font-body text-body-sm" {...props} />
    </div>
  ),
  thead: ({ node: _node, ...props }) => <thead className="bg-surface-container-low" {...props} />,
  tbody: ({ node: _node, ...props }) => (
    <tbody className="[&>tr:last-child>td]:border-b-0" {...props} />
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className="border-b border-border px-sm py-xs font-label text-label-md font-semibold text-primary"
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td className="border-b border-border px-sm py-xs align-top text-on-surface" {...props} />
  ),
  hr: ({ node: _node, ...props }) => <hr className="my-md border-border" {...props} />,
};

export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="min-w-0 max-w-none break-words font-body text-body-md text-on-surface">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
