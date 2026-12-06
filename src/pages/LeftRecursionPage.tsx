import TransformPage from './TransformPage';
import { removeLeftRecursion } from '../lib/transform';

const PRESETS = [
  { name: 'Expressions', values: { g: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id' } },
  { name: 'Indirect', values: { g: 'S -> A a | b\nA -> A c | S d | ε' } },
  { name: 'Compact style', values: { g: 'A->Aa|b' } },
  { name: 'Postfix', values: { g: 'S -> S S + | S S * | a' } },
  { name: 'Lists', values: { g: 'list -> list , item | item\nitem -> id | num' } },
];

export default function LeftRecursionPage() {
  return (
    <TransformPage
      title="Left recursion"
      intro={
        <>
          A rule like <code className="nowrap">A → A α</code> makes a top down parser call A forever. Rewriting it as <code className="nowrap">A → β A′</code> and{' '}
          <code className="nowrap">A′ → α A′ | ε</code> keeps the language and ends the loop. Indirect cases such as{' '}
          <code className="nowrap">S → A a, A → S d</code> are expanded first.
        </>
      }
      presets={PRESETS}
      run={removeLeftRecursion}
      changedText="Left recursion removed. New nonterminals are highlighted."
      unchangedText="This grammar has no left recursion, so it is unchanged."
    />
  );
}
