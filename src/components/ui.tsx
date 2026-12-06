import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { altToString, type Grammar, type Sym } from '../lib/grammar';
import type { Step } from '../lib/firstFollow';

/** Keeps a piece of state in the URL query so the page can be shared. */
export function useQueryState(key: string, fallback: string): [string, (v: string) => void] {
  const [params, setParams] = useSearchParams();
  const [value, setValue] = useState(() => params.get(key) ?? fallback);
  const timer = useRef<number | undefined>(undefined);
  const urlValue = params.get(key);

  useEffect(() => {
    if (urlValue !== null && urlValue !== value && timer.current === undefined) setValue(urlValue);
    // Only react to outside URL changes such as back and forward.
  }, [urlValue]);

  const set = (v: string) => {
    setValue(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(key, v);
          return next;
        },
        { replace: true, preventScrollReset: true },
      );
    }, 300);
  };
  return [value, set];
}

export function shareLink(values: Record<string, string>): string {
  const u = new URL(window.location.href);
  u.search = new URLSearchParams(values).toString();
  return u.toString();
}

export interface Preset {
  name: string;
  values: Record<string, string>;
}

export function Presets({ presets, current, onPick }: { presets: Preset[]; current: Record<string, string>; onPick: (p: Preset) => void }) {
  return (
    <div className="presets" role="group" aria-label="Examples">
      {presets.map((p) => {
        const active = Object.entries(p.values).every(([k, v]) => current[k] === v);
        return (
          <button key={p.name} type="button" className="preset" aria-pressed={active} onClick={() => onPick(p)}>
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

export function CopyButtons({ text, link, disabled = false }: { text: () => string; link: () => string; disabled?: boolean }) {
  const [done, setDone] = useState('');
  const copy = async (what: string, s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      setDone(what);
    } catch {
      setDone('Copy failed. Select the text and copy it by hand.');
    }
    window.setTimeout(() => setDone(''), 1800);
  };
  return (
    <div className="btn-row">
      <button type="button" className="btn" disabled={disabled} onClick={() => copy('Result copied', text())}>
        Copy result
      </button>
      <button type="button" className="btn" onClick={() => copy('Link copied', link())}>
        Copy link
      </button>
      <span className="toast" role="status" aria-live="polite">
        {done}
      </span>
    </div>
  );
}

export function GrammarFormat() {
  return (
    <details className="format">
      <summary>How to write a grammar</summary>
      <ul>
        <li>
          One rule per line: <code>A -&gt; α | β</code>. The first rule's left side is the start symbol.
        </li>
        <li>Put spaces between symbols, like <code>E -&gt; E + T</code>. Any symbol that has its own rule is a nonterminal; everything else is a terminal.</li>
        <li>
          Write ε as <code>ε</code>, <code>eps</code> or <code>^</code>, or leave an alternative empty.
        </li>
        <li>
          Without spaces, every character is a symbol and <code>A'</code> counts as one, so <code>E-&gt;TB</code> works too.
        </li>
        <li>
          <code>$</code> is reserved for the end of input. Text after <code>//</code> is a comment.
        </li>
      </ul>
    </details>
  );
}

export function StepsBox({ steps, title = 'How it was worked out', open = false }: { steps: Step[]; title?: string; open?: boolean }) {
  if (!steps.length) return null;
  return (
    <details className="sheet steps-box" open={open}>
      <summary>
        <h2>{title}</h2>
        <span className="sub">
          {steps.length} {steps.length === 1 ? 'step' : 'steps'}
        </span>
      </summary>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={i}>
            <h3>{s.title}</h3>
            <ul>
              {s.lines.map((l, j) => (
                <li key={j}>{l}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function Section({ title, sub, error = false, children }: { title: string; sub?: ReactNode; error?: boolean; children: ReactNode }) {
  return (
    <section className={error ? 'sheet is-error' : 'sheet'}>
      <div className="out-head">
        <h2>{title}</h2>
        {sub && <span className="sub">{sub}</span>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Status({ tone, children }: { tone: 'ok' | 'bad' | 'info'; children: ReactNode }) {
  return (
    <div className={`status ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function GrammarErrors({ errors }: { errors: { line: number; message: string }[] }) {
  return (
    <Section error title="The grammar has a problem">
      <ul className="errors">
        {errors.map((e, i) => (
          <li key={i}>
            <span className="where">Line {e.line}</span>
            <span>{e.message}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function GrammarView({ g, highlightNew = [] }: { g: Grammar; highlightNew?: Sym[] }) {
  return (
    <pre className="grammar-out mono">
      {g.nonterminals.map((nt) => (
        <span key={nt} className={`prod${highlightNew.includes(nt) ? ' new' : ''}`}>
          <span className="lhs">{nt}</span>
          <span className="arrow">→</span>
          {g.rules.get(nt)!.map((alt, i) => (
            <span key={i}>
              {i > 0 && <span className="bar">|</span>}
              {altToString(alt, g.mode)}
            </span>
          ))}
        </span>
      ))}
    </pre>
  );
}

export function SetView({ items }: { items: Sym[] }) {
  return (
    <span className="set mono">
      {'{ '}
      {items.map((s) => (
        <span key={s} className="tok">
          {s}
        </span>
      ))}
      {' }'}
    </span>
  );
}

export function PageHead({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | All In One Compiler`;
  }, [title]);
  return (
    <div className="page-head">
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}
