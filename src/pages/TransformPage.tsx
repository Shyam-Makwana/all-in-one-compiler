import { useMemo, type ReactNode } from 'react';
import { grammarToString, parseGrammar, type Grammar } from '../lib/grammar';
import type { TransformResult } from '../lib/transform';
import { CopyButtons, Empty, GrammarErrors, GrammarFormat, GrammarView, PageHead, Presets, Section, Status, StepsBox, shareLink, useQueryState, type Preset } from '../components/ui';

interface Props {
  title: string;
  intro: ReactNode;
  presets: Preset[];
  run: (g: Grammar) => TransformResult;
  changedText: string;
  unchangedText: string;
}

export default function TransformPage({ title, intro, presets, run, changedText, unchangedText }: Props) {
  const [text, setText] = useQueryState('g', presets[0].values.g);
  const parsed = useMemo(() => (text.trim() ? parseGrammar(text) : null), [text]);
  const result = useMemo(() => (parsed?.ok ? run(parsed.grammar) : null), [parsed, run]);
  const added = result && parsed?.ok ? result.grammar.nonterminals.filter((n) => !parsed.grammar.rules.has(n)) : [];

  return (
    <>
      <PageHead title={title}>{intro}</PageHead>
      <div className="workbench">
        <div className="sheet">
          <Presets presets={presets} current={{ g: text }} onPick={(p) => setText(p.values.g)} />
          <div className="field">
            <label htmlFor="g">Grammar</label>
            <textarea id="g" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={7} />
          </div>
          <GrammarFormat />
          <CopyButtons disabled={!parsed?.ok} text={() => (result ? grammarToString(result.grammar) : text)} link={() => shareLink({ g: text })} />
        </div>
        <div className="stack">
          {!parsed && (
            <Empty title="No grammar yet">
              <p>Type some rules or pick an example above.</p>
            </Empty>
          )}
          {parsed && !parsed.ok && <GrammarErrors errors={parsed.errors} />}
          {parsed?.ok && result && (
            <>
              <Section title="Result" sub={added.length ? `New: ${added.join(', ')}` : undefined}>
                <div className="stack">
                  <Status tone={result.changed ? 'ok' : 'info'}>{result.changed ? changedText : unchangedText}</Status>
                  {result.warnings.map((w) => (
                    <Status key={w} tone="bad">
                      {w}
                    </Status>
                  ))}
                  <GrammarView g={result.grammar} highlightNew={added} />
                </div>
              </Section>
              <StepsBox steps={result.steps} open />
            </>
          )}
        </div>
      </div>
    </>
  );
}
