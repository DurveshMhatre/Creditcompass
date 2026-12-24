/**
 * Dependency-free, HTML-safe Markdown subset parser for the Android AI Coach.
 *
 * It never interprets raw HTML: angle brackets stay plain text, and only
 * `http:`/`https:` links without embedded credentials become clickable.
 * Supports the subset the AI Coach is prompted to produce: headings, paragraphs,
 * bullet/numbered lists, fenced code blocks, blockquotes, inline code, bold,
 * italic, and links.
 */

export type MarkdownInlineToken = {
  type: 'text' | 'code' | 'link';
  text: string;
  bold?: boolean;
  italic?: boolean;
  url?: string;
};

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullet-list'; items: string[] }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'code'; text: string }
  | { type: 'quote'; text: string };

const MAX_SOURCE_LENGTH = 50_000;
const MAX_URL_LENGTH = 2048;

export function isSafeExternalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  if (!parsed.hostname) return false;
  if (parsed.username || parsed.password) return false;
  return true;
}

function normalizeSource(source: string): string {
  return source
    .slice(0, MAX_SOURCE_LENGTH)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function pushTextToken(
  tokens: MarkdownInlineToken[],
  text: string,
  bold: boolean,
  italic: boolean,
): void {
  if (!text) return;
  const previous = tokens[tokens.length - 1];
  if (
    previous &&
    previous.type === 'text' &&
    Boolean(previous.bold) === bold &&
    Boolean(previous.italic) === italic
  ) {
    previous.text += text;
    return;
  }
  const token: MarkdownInlineToken = { type: 'text', text };
  if (bold) token.bold = true;
  if (italic) token.italic = true;
  tokens.push(token);
}

function isWordChar(char: string | undefined): boolean {
  return Boolean(char && /[A-Za-z0-9]/.test(char));
}

/**
 * Parses inline emphasis, inline code, and links into flat tokens. Formatting is
 * intentionally non-nested; unmatched markers remain literal text.
 */
export function parseInlineMarkdown(text: string): MarkdownInlineToken[] {
  const tokens: MarkdownInlineToken[] = [];
  let index = 0;

  while (index < text.length) {
    const char = text[index];

    // Inline code: `code`
    if (char === '`') {
      const end = text.indexOf('`', index + 1);
      if (end > index + 1) {
        tokens.push({ type: 'code', text: text.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }

    // Bold: **text** or __text__
    if (
      !isWordChar(text[index - 1]) &&
      (text.startsWith('**', index) || text.startsWith('__', index))
    ) {
      const marker = text.slice(index, index + 2);
      const end = text.indexOf(marker, index + 2);
      if (end > index + 2) {
        const inner = text.slice(index + 2, end);
        if (!inner.includes('\n') && !inner.startsWith(' ') && !inner.endsWith(' ')) {
          pushTextToken(tokens, inner, true, false);
          index = end + 2;
          continue;
        }
      }
    }

    // Italic: *text* or _text_ (underscore requires word boundaries so snake_case stays intact)
    if (char === '*' || char === '_') {
      const validUnderscoreStart = char !== '_' || !isWordChar(text[index - 1]);
      const nextChar = text[index + 1];
      if (validUnderscoreStart && nextChar && nextChar !== ' ' && nextChar !== char) {
        const end = text.indexOf(char, index + 1);
        if (end > index + 1) {
          const inner = text.slice(index + 1, end);
          const validUnderscoreEnd = char !== '_' || !isWordChar(text[end + 1]);
          if (validUnderscoreEnd && !inner.includes('\n') && !inner.endsWith(' ')) {
            pushTextToken(tokens, inner, false, true);
            index = end + 1;
            continue;
          }
        }
      }
    }

    // Link: [label](url) — only safe http(s) URLs become links
    if (char === '[') {
      const closeLabel = text.indexOf(']', index + 1);
      if (closeLabel > index + 1 && text[closeLabel + 1] === '(') {
        const closeUrl = text.indexOf(')', closeLabel + 2);
        if (closeUrl > closeLabel + 2) {
          const label = text.slice(index + 1, closeLabel).trim();
          const url = text.slice(closeLabel + 2, closeUrl).trim();
          if (label && !/[\s\u0000-\u001F]/.test(url) && isSafeExternalUrl(url)) {
            tokens.push({ type: 'link', text: label, url });
            index = closeUrl + 1;
            continue;
          }
        }
      }
    }

    pushTextToken(tokens, char, false, false);
    index += 1;
  }

  return tokens;
}

/**
 * Parses block-level Markdown into a small render model. Unknown constructs
 * degrade to plain paragraphs, never HTML.
 */
export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const lines = normalizeSource(source).split('\n');
  const blocks: MarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  function flushParagraph(): void {
    const text = paragraphLines.join(' ').trim();
    if (text) blocks.push({ type: 'paragraph', text });
    paragraphLines = [];
  }

  let index = 0;
  while (index < lines.length) {
    const rawLine = lines[index];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      index += 1;
      continue;
    }

    // Fenced code block (unclosed fences consume the rest of the message safely)
    if (trimmed.startsWith('```')) {
      flushParagraph();
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: 'code', text: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      index += 1;
      continue;
    }

    // Heading (# through ######, rendered at three sizes). Only a whitespace-preceded
    // trailing hash sequence is treated as an optional closing marker, so "C#" stays intact.
    const heading = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: heading[2].trim() });
      index += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      flushParagraph();
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''));
        index += 1;
      }
      blocks.push({ type: 'quote', text: quoteLines.join(' ').trim() });
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      flushParagraph();
      const items: string[] = [];
      while (index < lines.length) {
        const match = /^[-*+]\s+(.+)$/.exec(lines[index].trim());
        if (!match) break;
        items.push(match[1].trim());
        index += 1;
      }
      blocks.push({ type: 'bullet-list', items });
      continue;
    }

    // Ordered list
    if (/^\d{1,3}[.)]\s+/.test(trimmed)) {
      flushParagraph();
      const items: string[] = [];
      while (index < lines.length) {
        const match = /^\d{1,3}[.)]\s+(.+)$/.exec(lines[index].trim());
        if (!match) break;
        items.push(match[1].trim());
        index += 1;
      }
      blocks.push({ type: 'ordered-list', items });
      continue;
    }

    paragraphLines.push(trimmed);
    index += 1;
  }

  flushParagraph();
  return blocks;
}
