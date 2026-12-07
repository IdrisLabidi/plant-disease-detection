export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] }
  | { type: 'boldItalic'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'code'; text: string }
  | { type: 'link'; label: InlineNode[]; url: string };

export type ListItem = {
  ordered: boolean;
  marker: string;
  indent: number;
  checked?: boolean;
  children: InlineNode[];
};

export type MarkdownBlock =
  | { type: 'heading'; level: number; children: InlineNode[] }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'blockquote'; children: InlineNode[] }
  | { type: 'list'; items: ListItem[] }
  | { type: 'table'; headers: InlineNode[][]; rows: InlineNode[][][] }
  | { type: 'hr' };

const SAFE_URL_RE = /^(https?:\/\/|mailto:)/i;
const WORD_CHAR_RE = /[A-Za-z0-9]/;
const ESCAPABLE_CHARS = new Set(['\\', '*', '_', '`', '[', ']', '~', '#', '-', '+', '>']);

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && WORD_CHAR_RE.test(ch);
}

function findClosingDelimiter(
  text: string,
  fromIndex: number,
  delimiter: string,
  allowIntraWord: boolean,
): number {
  let idx = fromIndex;
  while (idx <= text.length - delimiter.length) {
    if (text[idx] === '\\' && idx + 1 < text.length) {
      idx += 2;
      continue;
    }
    if (text.startsWith(delimiter, idx)) {
      const prev = idx > 0 ? text[idx - 1] : undefined;
      const next = text[idx + delimiter.length];
      // Prevent closing `**` inside `***` when looking for single `*`, or `foo_bar` underscores.
      if (delimiter.length === 1 && next === delimiter) {
        idx += 2;
        continue;
      }
      if (!allowIntraWord && (isWordChar(next) || next === '_')) {
        idx += delimiter.length;
        continue;
      }
      if (idx > fromIndex && prev !== ' ') {
        return idx;
      }
    }
    idx += 1;
  }
  return -1;
}

function pushText(nodes: InlineNode[], value: string) {
  if (!value) return;
  const last = nodes[nodes.length - 1];
  if (last && last.type === 'text') {
    last.text += value;
  } else {
    nodes.push({ type: 'text', text: value });
  }
}

export function parseInlineMarkdown(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Escaped literal character
    if (ch === '\\' && i + 1 < text.length && ESCAPABLE_CHARS.has(text[i + 1])) {
      pushText(nodes, text[i + 1]);
      i += 2;
      continue;
    }

    // Inline code
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1) {
        nodes.push({ type: 'code', text: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Link: [label](url)
    if (ch === '[') {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket !== -1 && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const labelText = text.slice(i + 1, closeBracket);
          const url = text.slice(closeBracket + 2, closeParen).trim();
          if (SAFE_URL_RE.test(url)) {
            nodes.push({
              type: 'link',
              label: parseInlineMarkdown(labelText),
              url,
            });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // Strikethrough: ~~text~~
    if (text.startsWith('~~', i)) {
      const end = findClosingDelimiter(text, i + 2, '~~', true);
      if (end !== -1) {
        nodes.push({
          type: 'strike',
          children: parseInlineMarkdown(text.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Bold + Italic: ***text*** or ___text___
    if (text.startsWith('***', i) || text.startsWith('___', i)) {
      const delim = text.slice(i, i + 3);
      const allowIntraWord = delim === '***';
      const prev = i > 0 ? text[i - 1] : undefined;
      const next = text[i + 3];
      if (next && next !== ' ' && (allowIntraWord || (!isWordChar(prev) && prev !== '_'))) {
        const end = findClosingDelimiter(text, i + 3, delim, allowIntraWord);
        if (end !== -1) {
          nodes.push({
            type: 'boldItalic',
            children: parseInlineMarkdown(text.slice(i + 3, end)),
          });
          i = end + 3;
          continue;
        }
      }
    }

    // Bold: **text** or __text__
    if (text.startsWith('**', i) || text.startsWith('__', i)) {
      const delim = text.slice(i, i + 2);
      const allowIntraWord = delim === '**';
      const prev = i > 0 ? text[i - 1] : undefined;
      const next = text[i + 2];
      if (next && next !== ' ' && (allowIntraWord || (!isWordChar(prev) && prev !== '_'))) {
        const end = findClosingDelimiter(text, i + 2, delim, allowIntraWord);
        if (end !== -1) {
          nodes.push({
            type: 'bold',
            children: parseInlineMarkdown(text.slice(i + 2, end)),
          });
          i = end + 2;
          continue;
        }
      }
    }

    // Italic: *text* or _text_
    if (ch === '*' || ch === '_') {
      const allowIntraWord = ch === '*';
      const prev = i > 0 ? text[i - 1] : undefined;
      const next = text[i + 1];
      if (
        next &&
        next !== ' ' &&
        next !== ch &&
        (allowIntraWord || (!isWordChar(prev) && prev !== '_'))
      ) {
        const end = findClosingDelimiter(text, i + 1, ch, allowIntraWord);
        if (end !== -1) {
          nodes.push({
            type: 'italic',
            children: parseInlineMarkdown(text.slice(i + 1, end)),
          });
          i = end + 1;
          continue;
        }
      }
    }

    pushText(nodes, ch);
    i += 1;
  }

  return nodes;
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const HR_RE = /^(?:[-*_]\s*){3,}$/;
const FENCE_RE = /^(`{3,}|~{3,})(.*)$/;
const UNORDERED_LIST_RE = /^(\s*)([-*+])\s+(.*)$/;
const ORDERED_LIST_RE = /^(\s*)(\d+[.)])\s+(.*)$/;
const TASK_RE = /^\[( |x|X)\]\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isBlockStarter(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line.trim()) return true;
  if (FENCE_RE.test(line.trim())) return true;
  if (HEADING_RE.test(line.trim())) return true;
  if (HR_RE.test(line.trim())) return true;
  if (line.trimStart().startsWith('>')) return true;
  if (UNORDERED_LIST_RE.test(line) || ORDERED_LIST_RE.test(line)) return true;
  if (
    index + 1 < lines.length &&
    line.includes('|') &&
    TABLE_SEP_RE.test(lines[index + 1])
  ) {
    return true;
  }
  return false;
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/<br\s*\/?>/gi, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block (safe when unclosed during streaming)
    const fenceMatch = FENCE_RE.exec(trimmed);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const language = fenceMatch[2].trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const closeTrimmed = lines[i].trim();
        if (
          closeTrimmed.startsWith(fenceChar.repeat(fenceLen)) &&
          closeTrimmed.replaceAll(fenceChar, '').trim() === ''
        ) {
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule (check before unordered list because `---` or `***` can match chars)
    if (HR_RE.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = HEADING_RE.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        children: parseInlineMarkdown(headingMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Table
    if (
      i + 1 < lines.length &&
      line.includes('|') &&
      TABLE_SEP_RE.test(lines[i + 1])
    ) {
      const headers = splitTableRow(line).map((cell) => parseInlineMarkdown(cell));
      const rows: InlineNode[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]).map((cell) => parseInlineMarkdown(cell)));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        children: parseInlineMarkdown(quoteLines.join('\n')),
      });
      continue;
    }

    // Lists (unordered & ordered)
    if (UNORDERED_LIST_RE.test(line) || ORDERED_LIST_RE.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const ulMatch = UNORDERED_LIST_RE.exec(current);
        const olMatch = ORDERED_LIST_RE.exec(current);
        if (!ulMatch && !olMatch) break;

        if (ulMatch) {
          const indent = Math.min(3, Math.floor(ulMatch[1].length / 2));
          let body = ulMatch[3];
          const taskMatch = TASK_RE.exec(body);
          let checked: boolean | undefined;
          if (taskMatch) {
            checked = taskMatch[1].toLowerCase() === 'x';
            body = taskMatch[2];
          }
          items.push({
            ordered: false,
            marker: indent > 0 ? '◦' : '•',
            indent,
            checked,
            children: parseInlineMarkdown(body),
          });
        } else if (olMatch) {
          const indent = Math.min(3, Math.floor(olMatch[1].length / 2));
          items.push({
            ordered: true,
            marker: olMatch[2],
            indent,
            children: parseInlineMarkdown(olMatch[3]),
          });
        }
        i += 1;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // Paragraph (join wrapped lines until blank line or next block)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      children: parseInlineMarkdown(paraLines.join('\n')),
    });
  }

  return blocks;
}
