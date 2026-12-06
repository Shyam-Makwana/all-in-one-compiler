import { useEffect } from 'react';
import { Link } from 'react-router';

const GROUPS = [
  {
    title: 'Grammars',
    rules: [
      { to: '/first-follow', lhs: 'First & Follow', rhs: 'FIRST and FOLLOW sets for any context free grammar, pass by pass.' },
      { to: '/left-recursion', lhs: 'Left recursion', rhs: 'Remove direct and indirect left recursion, so a top down parser can use the grammar.' },
      { to: '/left-factoring', lhs: 'Left factoring', rhs: 'Pull common prefixes out of alternatives until every choice starts differently.' },
      { to: '/ll1', lhs: 'LL(1) parser', rhs: 'Build the predictive parse table, spot conflicts, then trace a parse of your input.' },
    ],
  },
  {
    title: 'Source code',
    rules: [
      { to: '/tokenizer', lhs: 'Tokenizer', rhs: 'Split C code into lexemes: keywords, identifiers, literals, operators and separators.' },
      { to: '/compiler', lhs: 'Mini compiler', rhs: 'A small language for strings, chars and ints. See its tokens, parse tree, symbol table and three address code.' },
    ],
  },
  {
    title: 'Reference',
    rules: [{ to: '/ascii', lhs: 'ASCII', rhs: 'Every ASCII code in decimal, hex, octal and binary, plus a text converter.' }],
  },
];

export default function Home() {
  useEffect(() => {
    document.title = 'All In One Compiler';
  }, []);
  return (
    <>
      <div className="hero">
        <h1>All In One Compiler</h1>
        <p>
          The compiler design course on one page. Type a grammar or a bit of code and see every step, from FIRST sets to three address code.
          Nothing is sent to a server.
        </p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="rules-group" aria-labelledby={`g-${g.title}`}>
          <h2 id={`g-${g.title}`}>{g.title}</h2>
          <ul className="rules">
            {g.rules.map((r) => (
              <li key={r.to}>
                <Link to={r.to}>
                  <span className="lhs">{r.lhs}</span>
                  <span className="arrow" aria-hidden="true">
                    →
                  </span>
                  <span className="rhs">{r.rhs}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
