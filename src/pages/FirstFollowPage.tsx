import { useMemo } from 'react';
import { parseGrammar } from '../lib/grammar';
import { computeFirstFollow, ordered } from '../lib/firstFollow';
import { CopyButtons, Empty, GrammarErrors, GrammarFormat, PageHead, Presets, Section, SetView, StepsBox, shareLink, useQueryState, type Preset } from '../components/ui';

const PRESETS: Preset[] = [
  { name: 'Expressions', values: { g: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id" } },
  { name: 'Nullable chain', values: { g: 'S -> A B C d\nA -> a | ε\nB -> b | ε\nC -> c | ε' } },
  { name: 'Compact style', values: { g: 'E->TB\nB->+TB|^\nT->FY\nY->*FY|^\nF->a|(E)' } },
  { name: 'If statements', values: { g: 'stmt -> if ( cond ) stmt else_part | other\nelse_part -> else stmt | ε\ncond -> true | false' } },
];

export default function FirstFollowPage() {
  const [text, setText] = useQueryState('g', PRESETS[0].values.g);
  const parsed = useMemo(() => (text.trim() ? parseGrammar(text) : null), [text]);
  const result = useMemo(() => (parsed?.ok ? computeFirstFollow(parsed.grammar) : null), [parsed]);

  const asText = () => {
    if (!parsed?.ok || !result) return text;
    const g = parsed.grammar;
    return g.nonterminals
      .map((n) => `${n}\tFIRST = { ${ordered(result.first.get(n)!, g).join(', ')} }\tFOLLOW = { ${ordered(result.follow.get(n)!, g).join(', ')} }`)
      .join('\n');
  };

  return (
    <>
      <PageHead title="First & Follow">
        FIRST(A) is every terminal that can start a string derived from A. FOLLOW(A) is every terminal that can appear right after A. Both drive
        LL(1) table construction.
      </PageHead>
      <div className="workbench">
        <div className="sheet">
          <Presets presets={PRESETS} current={{ g: text }} onPick={(p) => setText(p.values.g)} />
          <div className="field">
            <label htmlFor="g">Grammar</label>
            <textarea id="g" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={8} />
          </div>
          <GrammarFormat />
          <CopyButtons disabled={!parsed?.ok} text={asText} link={() => shareLink({ g: text })} />
        </div>
        <div className="stack">
          {!parsed && (
            <Empty title="No grammar yet">
              <p>Type a rule like E -&gt; E + T | T, or pick an example above.</p>
            </Empty>
          )}
          {parsed && !parsed.ok && <GrammarErrors errors={parsed.errors} />}
          {parsed?.ok && result && (
            <>
              <Section
                title="Sets"
                sub={`Start symbol ${parsed.grammar.start}, ${parsed.grammar.terminals.length} terminals, ${parsed.grammar.mode === 'compact' ? 'one character per symbol' : 'symbols split on spaces'}`}
              >
                <div className="scroll-x">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Nonterminal</th>
                        <th scope="col">FIRST</th>
                        <th scope="col">FOLLOW</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.grammar.nonterminals.map((n) => (
                        <tr key={n}>
                          <th scope="row" className="mono">
                            {n}
                          </th>
                          <td>
                            <SetView items={ordered(result.first.get(n)!, parsed.grammar)} />
                          </td>
                          <td>
                            <SetView items={ordered(result.follow.get(n)!, parsed.grammar)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="hint">
                  Terminals: <span className="mono">{parsed.grammar.terminals.join('  ') || 'none'}</span>
                </p>
              </Section>
              <StepsBox steps={result.steps} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
