import { altToString, END, EPS, type Alt, type Grammar, type Sym } from './grammar';

export interface Step {
  title: string;
  lines: string[];
}

export interface FirstFollow {
  first: Map<Sym, Set<Sym>>;
  follow: Map<Sym, Set<Sym>>;
  nullable: Set<Sym>;
  steps: Step[];
}

const fmt = (s: Iterable<Sym>) => `{ ${[...s].join(', ')} }`;

export function firstOfSeq(seq: Alt, first: Map<Sym, Set<Sym>>, g: Grammar): Set<Sym> {
  const out = new Set<Sym>();
  for (const s of seq) {
    if (!g.rules.has(s)) {
      out.add(s);
      return out;
    }
    const f = first.get(s)!;
    for (const x of f) if (x !== EPS) out.add(x);
    if (!f.has(EPS)) return out;
  }
  out.add(EPS);
  return out;
}

export function computeFirstFollow(g: Grammar): FirstFollow {
  const steps: Step[] = [];
  const first = new Map<Sym, Set<Sym>>(g.nonterminals.map((n) => [n, new Set()]));
  const prod = (a: Sym, alt: Alt) => `${a} → ${altToString(alt, g.mode)}`;

  for (let pass = 1, changed = true; changed; pass++) {
    changed = false;
    const lines: string[] = [];
    for (const a of g.nonterminals)
      for (const alt of g.rules.get(a)!) {
        const f = firstOfSeq(alt, first, g);
        const target = first.get(a)!;
        const added = [...f].filter((x) => !target.has(x));
        if (added.length) {
          added.forEach((x) => target.add(x));
          changed = true;
          lines.push(`FIRST(${a}) gets ${fmt(added)} from ${prod(a, alt)}`);
        }
      }
    if (lines.length) steps.push({ title: `FIRST, pass ${pass}`, lines });
    else steps.push({ title: `FIRST, pass ${pass}`, lines: ['Nothing changed, so the FIRST sets are final.'] });
  }

  const follow = new Map<Sym, Set<Sym>>(g.nonterminals.map((n) => [n, new Set()]));
  follow.get(g.start)!.add(END);
  steps.push({ title: 'FOLLOW, start symbol', lines: [`FOLLOW(${g.start}) gets { $ } because ${g.start} is the start symbol`] });

  for (let pass = 1, changed = true; changed; pass++) {
    changed = false;
    const lines: string[] = [];
    for (const a of g.nonterminals)
      for (const alt of g.rules.get(a)!)
        alt.forEach((b, i) => {
          if (!g.rules.has(b)) return;
          const target = follow.get(b)!;
          const rest = alt.slice(i + 1);
          const fr = firstOfSeq(rest, first, g);
          const add = (xs: Sym[], why: string) => {
            const added = xs.filter((x) => !target.has(x));
            if (!added.length) return;
            added.forEach((x) => target.add(x));
            changed = true;
            lines.push(`FOLLOW(${b}) gets ${fmt(added)} ${why} in ${prod(a, alt)}`);
          };
          if (rest.length) add([...fr].filter((x) => x !== EPS), `from FIRST(${altToString(rest, g.mode)})`);
          if (fr.has(EPS) && a !== b) add([...follow.get(a)!], rest.length ? `from FOLLOW(${a}) since what follows can vanish` : `from FOLLOW(${a}) since ${b} ends the rule`);
        });
    steps.push({ title: `FOLLOW, pass ${pass}`, lines: lines.length ? lines : ['Nothing changed, so the FOLLOW sets are final.'] });
  }

  const nullable = new Set(g.nonterminals.filter((n) => first.get(n)!.has(EPS)));
  return { first, follow, nullable, steps };
}

/** Orders a set for display: terminals in grammar order, then $ and ε. */
export function ordered(set: Set<Sym>, g: Grammar): Sym[] {
  const rank = (s: Sym) => (s === EPS ? 1e6 + 1 : s === END ? 1e6 : g.terminals.indexOf(s));
  return [...set].sort((a, b) => rank(a) - rank(b));
}
