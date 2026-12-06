import TransformPage from './TransformPage';
import { leftFactor } from '../lib/transform';

const PRESETS = [
  { name: 'Dangling else', values: { g: 'S -> i E t S | i E t S e S | a\nE -> b' } },
  { name: 'Nested prefixes', values: { g: 'A -> a b c | a b d | a e | f' } },
  { name: 'Compact style', values: { g: 'A->aB|aC' } },
  { name: 'Textbook', values: { g: 'S -> a S S b S | a S a S b | a b b | b' } },
  { name: 'Declarations', values: { g: 'decl -> type id ; | type id = expr ; | type id ( params ) ;\ntype -> int | char\nexpr -> num\nparams -> type id' } },
];

export default function LeftFactoringPage() {
  return (
    <TransformPage
      title="Left factoring"
      intro={
        <>
          When two alternatives start the same way, a parser with one token of lookahead cannot pick between them. Factoring <code className="nowrap">A → α β₁ | α β₂</code> into{' '}
          <code className="nowrap">A → α A′</code> and <code className="nowrap">A′ → β₁ | β₂</code> delays the choice until the input tells them apart.
        </>
      }
      presets={PRESETS}
      run={leftFactor}
      changedText="Common prefixes factored out. New nonterminals are highlighted."
      unchangedText="No alternatives share a prefix, so the grammar is unchanged."
    />
  );
}
