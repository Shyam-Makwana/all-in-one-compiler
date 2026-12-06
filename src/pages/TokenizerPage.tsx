import { useMemo, type ReactNode } from 'react';
import { tokenizeC, type Token, type TokenKind } from '../lib/tokenizer';
import { CopyButtons, Empty, PageHead, Presets, Section, Status, shareLink, useQueryState, type Preset } from '../components/ui';

const PRESETS: Preset[] = [
  { name: 'Array', values: { c: 'int a[10];' } },
  {
    name: 'Hello world',
    values: { c: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, world\\n");\n    return 0;\n}' },
  },
  {
    name: 'Loop',
    values: {
      c: '/* sum of even numbers */\nint sum = 0;\nfor (int i = 0; i <= 100; i++) {\n    if (i % 2 == 0 && i != 50)\n        sum += i;\n}\nfloat avg = sum / 50.0f;',
    },
  },
  { name: 'With errors', values: { c: 'int 2nd = 5;\nchar c = \'\';\nchar *s = "never closed;\nint x = y @ 3;' } },
];

const KIND_CLASS: Partial<Record<TokenKind, string>> = {
  Integer: 'tk-lit',
  Float: 'tk-lit',
  'Char literal': 'tk-lit',
  'String literal': 'tk-lit',
  'Arithmetic operator': 'tk-op',
  'Relational operator': 'tk-op',
  'Logical operator': 'tk-op',
  'Bitwise operator': 'tk-op',
  'Assignment operator': 'tk-op',
  'Other operator': 'tk-op',
};
const cls = (k: TokenKind) => KIND_CLASS[k] ?? `tk-${k}`;

/** Renders the source with each token wrapped, so the colours show what the scanner saw. */
function SourceView({ src, tokens }: { src: string; tokens: Token[] }) {
  const lines = src.split('\n');
  const offsets: number[] = [];
  lines.reduce((acc, l) => (offsets.push(acc), acc + l.length + 1), 0);
  const parts: ReactNode[] = [];
  let pos = 0;
  tokens.forEach((t, i) => {
    const start = offsets[t.line - 1] + t.col - 1;
    if (start > pos) parts.push(src.slice(pos, start));
    parts.push(
      <span key={i} className={cls(t.kind)} title={t.kind}>
        {t.lexeme}
      </span>,
    );
    pos = start + t.lexeme.length;
  });
  parts.push(src.slice(pos));
  return <pre className="source-view mono">{parts}</pre>;
}

export default function TokenizerPage() {
  const [src, setSrc] = useQueryState('c', PRESETS[1].values.c);
  const result = useMemo(() => (src.trim() ? tokenizeC(src) : null), [src]);
  const shown = result?.tokens.filter((t) => t.kind !== 'Comment') ?? [];
  const countMap = new Map<TokenKind, number>();
  shown.forEach((t) => countMap.set(t.kind, (countMap.get(t.kind) ?? 0) + 1));
  const counts = [...countMap];

  const asText = () => shown.map((t) => `${t.line}:${t.col}\t${t.kind}\t${t.lexeme}`).join('\n');

  return (
    <>
      <PageHead title="Tokenizer">
        The first phase of a C compiler. The scanner reads characters left to right, always takes the longest match, and turns them into tokens.
        Spaces and comments are dropped.
      </PageHead>
      <div className="workbench">
        <div className="sheet">
          <Presets presets={PRESETS} current={{ c: src }} onPick={(p) => setSrc(p.values.c)} />
          <div className="field">
            <label htmlFor="c">C code</label>
            <textarea id="c" value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} rows={10} />
          </div>
          <CopyButtons disabled={!result} text={asText} link={() => shareLink({ c: src })} />
        </div>
        <div className="stack">
          {!result ? (
            <Empty title="No code yet">
              <p>Paste some C, or pick an example above.</p>
            </Empty>
          ) : (
            <>
              {result.errors.length > 0 && (
                <Section error title="Lexical errors" sub={`${result.errors.length} found`}>
                  <ul className="errors">
                    {result.errors.map((e, i) => (
                      <li key={i}>
                        <span className="where">
                          {e.line}:{e.col}
                        </span>
                        <span>{e.message}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              <Section title="What the scanner saw" sub="Hover a token for its kind">
                <SourceView src={src} tokens={result.tokens} />
              </Section>
              <Section title="Lexemes" sub={`${shown.length} tokens`}>
                {shown.length === 0 ? (
                  <Status tone="info">No tokens, only comments or whitespace.</Status>
                ) : (
                  <>
                    <ul className="counts">
                      {counts.map(([k, n]) => (
                        <li key={k}>
                          {k}: <b>{n}</b>
                        </li>
                      ))}
                    </ul>
                    <div className="scroll-x">
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">Line:col</th>
                            <th scope="col">Lexeme</th>
                            <th scope="col">Token</th>
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((t, i) => (
                            <tr key={i}>
                              <td className="mono">
                                {t.line}:{t.col}
                              </td>
                              <td className="mono">
                                <span className={cls(t.kind)}>{t.lexeme}</span>
                              </td>
                              <td>{t.kind}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </Section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
