import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function normalizeOutputText(raw: string): string {
  let cleaned = String(raw || '').replace(/<thought>[\s\S]*?<\/thought>/gi, '');
  if (!cleaned.includes('\n') && cleaned.includes('\\n')) {
    cleaned = cleaned.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n');
  }
  return cleaned.replace(/\r\n/g, '\n').trim();
}

// eslint-disable-next-line react-refresh/only-export-components
export function stripMarkdownForSpeech(raw: string): string {
  return normalizeOutputText(raw)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*[^*\n]+?\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      parts.push(
        <code
          key={k}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-[#050505] border border-[#2A2A2A] font-mono text-[0.85em] text-[#00E5FF]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      parts.push(
        <strong key={k} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1);
      parts.push(
        <a
          key={k}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#00E5FF] underline hover:text-[#33ECFF]"
        >
          {label}
        </a>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      parts.push(
        <em key={k} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      parts.push(token);
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

const CodeBlock: React.FC<{ code: string; lang: string }> = ({ code, lang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-2 rounded-lg border border-[#2A2A2A] bg-[#050505] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#2A2A2A] bg-[#0B0F19] text-[11px] font-mono text-slate-400">
        <span>{lang || 'text'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-[#00E5FF]"
        >
          {copied ? <Check className="w-3 h-3 text-[#00FF80]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 text-xs font-mono text-slate-200 overflow-x-auto whitespace-pre">
        {code}
      </pre>
    </div>
  );
};

interface MarkdownOutputProps {
  content: string;
  className?: string;
}

export const MarkdownOutput: React.FC<MarkdownOutputProps> = ({ content, className = '' }) => {
  const normalized = normalizeOutputText(content);
  if (!normalized) {
    return null;
  }

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push(<CodeBlock key={`b-${blockIdx++}`} code={codeLines.join('\n')} lang={lang} />);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`b-${blockIdx++}`} className="border-[#2A2A2A] my-2" />);
      i += 1;
      continue;
    }

    // Headings # .. ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const headingCls =
        level === 1
          ? 'text-base font-bold text-white pt-1'
          : level === 2
          ? 'text-sm font-bold text-white pt-1'
          : 'text-sm font-semibold text-[#00E5FF] pt-0.5';
      blocks.push(
        <div key={`b-${blockIdx}`} className={headingCls}>
          {renderInlineMarkdown(headingText, `h-${blockIdx}`)}
        </div>
      );
      blockIdx += 1;
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`b-${blockIdx}`}
          className="border-l-2 border-[#00E5FF]/60 pl-3 py-0.5 text-slate-300 italic space-y-1"
        >
          {quoteLines.map((ql, idx) => (
            <div key={idx}>{renderInlineMarkdown(ql, `q-${blockIdx}-${idx}`)}</div>
          ))}
        </blockquote>
      );
      blockIdx += 1;
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ul key={`b-${blockIdx}`} className="list-disc pl-5 space-y-1 text-slate-100">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item, `ul-${blockIdx}-${idx}`)}</li>
          ))}
        </ul>
      );
      blockIdx += 1;
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ol key={`b-${blockIdx}`} className="list-decimal pl-5 space-y-1 text-slate-100">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item, `ol-${blockIdx}-${idx}`)}</li>
          ))}
        </ol>
      );
      blockIdx += 1;
      continue;
    }

    // Regular paragraph (accumulate consecutive non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim.startsWith('```') ||
        /^(-{3,}|\*{3,})$/.test(curTrim) ||
        /^#{1,4}\s+/.test(curTrim) ||
        curTrim.startsWith('>') ||
        /^[-*•]\s+/.test(curTrim) ||
        /^\d+[.)]\s+/.test(curTrim)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push(
      <p key={`b-${blockIdx}`} className="leading-relaxed">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInlineMarkdown(pl, `p-${blockIdx}-${idx}`)}
          </React.Fragment>
        ))}
      </p>
    );
    blockIdx += 1;
  }

  return <div className={`space-y-2.5 break-words ${className}`}>{blocks}</div>;
};
