import { Fragment, type ReactNode } from 'react';
import { MEMO_TIME, parseClock } from '@shared/memo';
import { t } from '../i18n';

/**
 * Hiển thị memo markdown (tập con: `#`, `##`, `- `, `**đậm**`) bằng phần tử React, không dùng innerHTML.
 * Mốc `[mm:ss]` thành nút nhảy tới câu trong bản ghi (FR-MEMO-007).
 */
export function MemoMarkdown({ text, onJump }: { text: string; onJump: (ms: number) => void }) {
  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`ul${blocks.length}`}>{list}</ul>);
    list = [];
  };
  text.split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    if (/^-\s+/.test(line)) {
      list.push(<li key={i}>{inline(line.replace(/^-\s+/, ''), onJump)}</li>);
      return;
    }
    flush();
    if (!line.trim()) return;
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h?.[1] && h[2] !== undefined) {
      const Tag = h[1].length === 1 ? 'h2' : 'h3';
      blocks.push(<Tag key={i}>{inline(h[2], onJump)}</Tag>);
    } else {
      blocks.push(<p key={i}>{inline(line, onJump)}</p>);
    }
  });
  flush();
  return <div className="memo-doc">{blocks}</div>;
}

function inline(text: string, onJump: (ms: number) => void): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={i}>{times(part.slice(2, -2), onJump)}</strong>
      ) : (
        <Fragment key={i}>{times(part, onJump)}</Fragment>
      ),
    );
}

function times(text: string, onJump: (ms: number) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MEMO_TIME)) {
    const label = m[0].slice(1, -1);
    const ms = parseClock(label);
    if (ms === null || m.index === undefined) continue;
    out.push(text.slice(last, m.index));
    out.push(
      <button
        key={m.index}
        type="button"
        className="memo-time"
        aria-label={t('memo.page.jumpTo', { time: label })}
        onClick={() => onJump(ms)}
      >
        {label}
      </button>,
    );
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}
