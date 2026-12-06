import { useMemo } from 'react';
import { compileMini, type TreeNode } from '../lib/mini';
import { CopyButtons, Empty, PageHead, Presets, Section, Status, shareLink, useQueryState, type Preset } from '../components/ui';

const ALL = `string pqr = "Shyam";
string xyz = "am";
string s;
string str = pqr + xyz;
string name = "Shyam" + "Makwana";
char c;
char d = 'S';
int pos = pqr ? xyz;`;

const PRESETS: Preset[] = [
  { name: 'Every statement', values: { p: ALL } },
  { name: 'String values', values: { p: 'string str = "Shyam" + "Makwana";' } },
  { name: 'With errors', values: { p: "string s = ;\nchar c = 'AB';\nint n = s ? c\nstring s;\nstring t = a <-> b;" } },
];

const GRAMMAR = `START -> EXPR ;
EXPR  -> string VARNAME STR | char VARNAME CHAR | int VARNAME INT
STR   -> ASSGN STR1 | ε
STR1  -> VARNAME SOP VARNAME | "VALUESTR" STR2
STR2  -> SOP "VALUESTR" | ε
CHAR  -> ASSGN CHAR1 | ε
CHAR1 -> 'VALUECHAR'
INT   -> ASSGN INT1
INT1  -> VARNAME IOP VARNAME
ASSGN -> =
SOP   -> + | - | <->
IOP   -> ?`;

function Tree({ node }: { node: TreeNode }) {
  const label = node.token ? (
    <>
      {node.label && <span className="nt">{node.label} </span>}
      <span className="leaf">{node.token.text}</span>
    </>
  ) : node.label === 'ε' ? (
    <span className="eps">ε</span>
  ) : (
    <span className="nt">{node.label}</span>
  );
  return (
    <li>
      {label}
      {node.children.length > 0 && (
        <ul>
          {node.children.map((c, i) => (
            <Tree key={i} node={c} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function CompilerPage() {
  const [src, setSrc] = useQueryState('p', ALL);
  const r = useMemo(() => (src.trim() ? compileMini(src) : null), [src]);

  const asText = () => {
    if (!r) return src;
    const out = r.statements.flatMap((s) => [`Line ${s.line}: ${s.kind}`, ...s.tac.map((t) => `  ${t}`)]);
    if (r.errors.length) out.push('', 'Errors', ...r.errors.map((e) => `  ${e.line}:${e.col} ${e.phase}: ${e.message}`));
    return out.join('\n');
  };

  return (
    <>
      <PageHead title="Mini compiler">
        A small language I designed for strings, chars and ints. Each line goes through the lexer, the parser and a semantic check, then
        becomes three address code.
      </PageHead>
      <div className="workbench">
        <div className="stack">
          <div className="sheet">
            <Presets presets={PRESETS} current={{ p: src }} onPick={(p) => setSrc(p.values.p)} />
            <div className="field">
              <label htmlFor="p">Program</label>
              <textarea id="p" value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} rows={9} />
            </div>
            <CopyButtons disabled={!r} text={asText} link={() => shareLink({ p: src })} />
          </div>
          <details className="sheet steps-box">
            <summary>
              <h2>Language rules</h2>
            </summary>
            <div className="stack">
              <ul className="hint">
                <li>Every statement ends with a semicolon.</li>
                <li>Names start with a letter. String values go in double quotes and a char value is one character in single quotes.</li>
                <li>
                  <code>+</code>, <code>-</code> and <code>&lt;-&gt;</code> work on strings. <code>a ? b</code> gives the position of b inside a.
                </li>
              </ul>
              <pre className="grammar-out mono">{GRAMMAR}</pre>
            </div>
          </details>
        </div>
        <div className="stack">
          {!r ? (
            <Empty title="No program yet">
              <p>Write a statement like string s = "hi"; or pick an example above.</p>
            </Empty>
          ) : (
            <>
              {r.errors.length === 0 ? (
                <Status tone="ok">
                  Compiled {r.statements.length} {r.statements.length === 1 ? 'statement' : 'statements'} with no errors.
                </Status>
              ) : (
                <Section error title="Errors" sub={`${r.errors.length} found`}>
                  <ul className="errors">
                    {r.errors.map((e, i) => (
                      <li key={i}>
                        <span className="where">
                          {e.line}:{e.col}
                        </span>
                        <span className="phase">{e.phase}</span>
                        <span>{e.message}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              {r.warnings.length > 0 && (
                <Section title="Warnings">
                  <ul className="errors warn">
                    {r.warnings.map((e, i) => (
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

              <Section title="Statements" sub="Parse tree and three address code">
                {r.statements.length === 0 ? (
                  <Status tone="info">No statement parsed. Fix the errors above.</Status>
                ) : (
                  r.statements.map((s, i) => (
                    <div className="stmt" key={i}>
                      <div className="stmt-head">
                        <code>{s.source}</code>
                        <span className="hint">
                          Line {s.line}: {s.kind}
                        </span>
                      </div>
                      <div className="stmt-cols">
                        <div className="scroll-x">
                          <ul className="tree mono">
                            <Tree node={s.tree} />
                          </ul>
                        </div>
                        <div>
                          <p className="label">Three address code</p>
                          {s.tac.length ? <pre className="tac mono">{s.tac.join('\n')}</pre> : <p className="tac">None. A declaration only adds the name to the symbol table.</p>}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </Section>

              {r.symbols.length > 0 && (
                <Section title="Symbol table">
                  <div className="scroll-x">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Type</th>
                          <th scope="col">Declared on line</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.symbols.map((s) => (
                          <tr key={s.name}>
                            <td className="mono">{s.name}</td>
                            <td className="mono">{s.type}</td>
                            <td>{s.line}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Section>
              )}

              <details className="sheet steps-box">
                <summary>
                  <h2>Tokens</h2>
                  <span className="sub">{r.tokens.length} from the lexer</span>
                </summary>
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
                      {r.tokens.map((t, i) => (
                        <tr key={i}>
                          <td className="mono">
                            {t.line}:{t.col}
                          </td>
                          <td className="mono">{t.text}</td>
                          <td>{t.kind}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </div>
      </div>
    </>
  );
}
