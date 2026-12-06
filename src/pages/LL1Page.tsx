import { useMemo } from 'react';
import { Link } from 'react-router';
import { altToString, END, parseGrammar } from '../lib/grammar';
import { buildLL1, parseLL1, tokenizeInput } from '../lib/ll1';
import { hasLeftRecursion } from '../lib/transform';
import { CopyButtons, Empty, GrammarErrors, GrammarFormat, PageHead, Presets, Section, Status, StepsBox, shareLink, useQueryState, type Preset } from '../components/ui';

const EXPR = "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id";
const PRESETS: Preset[] = [
  { name: 'Expressions', values: { g: EXPR, s: 'id + id * id' } },
  { name: 'Bad input', values: { g: EXPR, s: 'id + * id' } },
  { name: 'Dangling else', values: { g: "S -> i E t S S' | a\nS' -> e S | ε\nE -> b", s: 'i b t i b t a e a' } },
  { name: 'Left recursive', values: { g: 'E -> E + T | T\nT -> id', s: 'id + id' } },
  { name: 'Balanced brackets', values: { g: 'S -> ( S ) S | ε', s: '( ( ) ( ) )' } },
];

export default function LL1Page() {
  const [text, setText] = useQueryState('g', PRESETS[0].values.g);
  const [input, setInput] = useQueryState('s', PRESETS[0].values.s);
  const parsed = useMemo(() => (text.trim() ? parseGrammar(text) : null), [text]);
  const table = useMemo(() => (parsed?.ok ? buildLL1(parsed.grammar) : null), [parsed]);
  const trace = useMemo(() => {
    if (!parsed?.ok || !table || !input.trim()) return null;
    return parseLL1(table, parsed.grammar, tokenizeInput(input, parsed.grammar));
  }, [parsed, table, input]);
  const leftRec = parsed?.ok ? hasLeftRecursion(parsed.grammar) : [];

  const asText = () => {
    if (!parsed?.ok || !table) return text;
    const g = parsed.grammar;
    const rows = g.nonterminals.map((n) =>
      [n, ...table.columns.map((c) => (table.cells.get(n)!.get(c) ?? []).map((a) => `${n} -> ${altToString(a, g.mode)}`).join(' / '))].join('\t'),
    );
    const out = [['', ...table.columns].join('\t'), ...rows];
    if (trace) out.push('', 'Stack\tInput\tAction', ...trace.rows.map((r) => `${r.stack.join(' ')}\t${r.input.join(' ')}\t${r.action}`));
    return out.join('\n');
  };

  return (
    <>
      <PageHead title="LL(1) parser">
        A predictive parser reads one token, looks at the top of its stack and picks exactly one rule from the table. A cell with two rules is a
        conflict, which means the grammar is not LL(1).
      </PageHead>
      <div className="workbench wide-out">
        <div className="sheet">
          <Presets presets={PRESETS} current={{ g: text, s: input }} onPick={(p) => (setText(p.values.g), setInput(p.values.s))} />
          <div className="field">
            <label htmlFor="g">Grammar</label>
            <textarea id="g" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={7} />
          </div>
          <div className="field">
            <label htmlFor="s">Input to parse</label>
            <input id="s" type="text" value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off" />
            <p className="hint">Separate tokens with spaces. For a compact grammar, each character is a token. Do not add $.</p>
          </div>
          <GrammarFormat />
          <CopyButtons disabled={!parsed?.ok} text={asText} link={() => shareLink({ g: text, s: input })} />
        </div>
        <div className="stack">
          {!parsed && (
            <Empty title="No grammar yet">
              <p>Type some rules or pick an example above.</p>
            </Empty>
          )}
          {parsed && !parsed.ok && <GrammarErrors errors={parsed.errors} />}
          {parsed?.ok && table && (
            <>
              <Section title="Parse table" sub="Rows are nonterminals, columns are lookahead tokens">
                <div className="stack">
                  {table.conflicts.length ? (
                    <Status tone="bad">
                      <span>
                        Not LL(1): {table.conflicts.length} {table.conflicts.length === 1 ? 'cell has' : 'cells have'} more than one rule (
                        {table.conflicts.map((c) => `M[${c.nt}, ${c.t}]`).join(', ')}).
                        {leftRec.length > 0 && (
                          <>
                            {' '}
                            The grammar is left recursive in {leftRec.join(', ')}.{' '}
                            <Link to={`/left-recursion?${new URLSearchParams({ g: text })}`}>Remove left recursion</Link>
                          </>
                        )}
                      </span>
                    </Status>
                  ) : (
                    <Status tone="ok">The grammar is LL(1). Every cell has at most one rule.</Status>
                  )}
                  <div className="scroll-x">
                    <table className="ll1 mono">
                      <thead>
                        <tr>
                          <th scope="col" className="rowhead">
                            <span className="sr-only">Nonterminal</span>
                          </th>
                          {table.columns.map((c) => (
                            <th key={c} scope="col">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parsed.grammar.nonterminals.map((n) => (
                          <tr key={n}>
                            <th scope="row" className="rowhead">
                              {n}
                            </th>
                            {table.columns.map((c) => {
                              const alts = table.cells.get(n)!.get(c) ?? [];
                              return (
                                <td key={c} className={alts.length > 1 ? 'conflict' : alts.length ? '' : 'blank'}>
                                  {alts.length ? (
                                    alts.map((a, i) => (
                                      <div key={i}>
                                        {n} → {altToString(a, parsed.grammar.mode)}
                                      </div>
                                    ))
                                  ) : (
                                    <span aria-label="empty">·</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Section>

              <Section title="Parse trace" sub={trace ? `${trace.rows.length} moves` : undefined}>
                {!trace ? (
                  <Empty title="Nothing to parse">
                    <p>Type tokens in the input box, like id + id * id.</p>
                  </Empty>
                ) : (
                  <div className="stack">
                    {trace.accepted ? <Status tone="ok">Accepted. The input is a sentence of this grammar.</Status> : <Status tone="bad">Rejected. {trace.error}</Status>}
                    <div className="scroll-x">
                      <table className="trace mono">
                        <thead>
                          <tr>
                            <th scope="col">#</th>
                            <th scope="col">Stack</th>
                            <th scope="col" className="r">
                              Input
                            </th>
                            <th scope="col">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trace.rows.map((r, i) => (
                            <tr key={i} className={r.kind}>
                              <td>{i + 1}</td>
                              <td className="stack">{r.stack.join(' ')}</td>
                              <td className="r">{r.input.join(' ')}</td>
                              <td>{r.action}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="hint">The top of the stack is on the right. {END} marks the bottom of the stack and the end of input.</p>
                  </div>
                )}
              </Section>
              <StepsBox steps={table.steps} title="How the table was filled" />
            </>
          )}
        </div>
      </div>
    </>
  );
}
