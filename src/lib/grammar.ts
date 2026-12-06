export const EPS = 'ε';
export const END = '$';

export type Sym = string;
export type Alt = Sym[]; // empty array means ε

export interface Grammar {
  start: Sym;
  nonterminals: Sym[];
  terminals: Sym[];
  rules: Map<Sym, Alt[]>;
  mode: 'spaced' | 'compact';
}

export interface GrammarError {
  line: number;
  message: string;
}

export type ParseResult = { ok: true; grammar: Grammar } | { ok: false; errors: GrammarError[] };

const EPS_WORDS = new Set(['ε', 'eps', 'epsilon', '^', '#', 'λ']);
const ARROW = /->|→|::=/;

export const isEps = (s: string) => EPS_WORDS.has(s);

/** Compact mode: every character is a symbol; an uppercase letter plus trailing primes is one nonterminal. */
function splitCompact(text: string): Sym[] {
  const out: Sym[] = [];
  for (let i = 0; i < text.length; i++) {
    let s = text[i];
    if (/[A-Z]/.test(s)) while (text[i + 1] === "'") s += text[++i];
    out.push(s);
  }
  return out;
}

/**
 * One rule per line: `A -> α | β`. Syms are separated by spaces; if no alternative
 * contains a space the grammar is read in compact mode (one character per symbol).
 */
export function parseGrammar(text: string): ParseResult {
  const errors: GrammarError[] = [];
  const raw: { line: number; lhs: string; alts: string[] }[] = [];
  text.split('\n').forEach((lineText, i) => {
    const line = i + 1;
    const t = lineText.replace(/\/\/.*$/, '').trim();
    if (!t) return;
    const m = t.split(ARROW);
    if (m.length !== 2) {
      errors.push({ line, message: m.length < 2 ? 'Missing an arrow. Write rules as  A -> α | β' : 'More than one arrow on this line.' });
      return;
    }
    const lhs = m[0].trim();
    if (!lhs) errors.push({ line, message: 'The left side of the arrow is empty.' });
    else if (/\s/.test(lhs)) errors.push({ line, message: `The left side "${lhs}" must be a single nonterminal.` });
    raw.push({ line, lhs, alts: m[1].split('|').map((a) => a.trim()) });
  });
  if (errors.length) return { ok: false, errors };
  if (!raw.length) return { ok: false, errors: [{ line: 1, message: 'Enter at least one rule.' }] };

  const mode = raw.some((r) => r.alts.some((a) => /\s/.test(a))) ? 'spaced' : 'compact';
  const rules = new Map<Sym, Alt[]>();
  for (const r of raw) {
    const list = rules.get(r.lhs) ?? [];
    for (const a of r.alts) {
      const syms = (mode === 'spaced' ? a.split(/\s+/).filter(Boolean) : isEps(a) ? [a] : splitCompact(a)).filter((s) => !isEps(s));
      if (!list.some((x) => same(x, syms))) list.push(syms);
    }
    rules.set(r.lhs, list);
  }
  const nonterminals = [...rules.keys()];
  const terminals: Sym[] = [];
  for (const alts of rules.values())
    for (const alt of alts)
      for (const s of alt) if (!rules.has(s) && !terminals.includes(s)) terminals.push(s);
  if (terminals.includes(END)) return { ok: false, errors: [{ line: 1, message: '"$" is reserved for the end of input.' }] };
  return { ok: true, grammar: { start: raw[0].lhs, nonterminals, terminals, rules, mode } };
}

export const same = (a: Alt, b: Alt) => a.length === b.length && a.every((s, i) => s === b[i]);

export function altToString(alt: Alt, mode: Grammar['mode'] = 'spaced'): string {
  if (!alt.length) return EPS;
  return mode === 'compact' ? alt.join('') : alt.join(' ');
}

export function grammarToString(g: Grammar): string {
  return g.nonterminals
    .map((nt) => `${nt} -> ${(g.rules.get(nt) ?? []).map((a) => altToString(a, g.mode)).join(' | ')}`)
    .join('\n');
}

export function buildGrammar(start: Sym, rules: Map<Sym, Alt[]>, mode: Grammar['mode']): Grammar {
  const nonterminals = [...rules.keys()];
  const terminals: Sym[] = [];
  for (const alts of rules.values())
    for (const alt of alts) for (const s of alt) if (!rules.has(s) && !terminals.includes(s)) terminals.push(s);
  return { start, nonterminals, terminals, rules, mode };
}

/** Picks an unused name like A' or A'' for a new nonterminal. */
export function freshName(base: Sym, taken: Set<Sym>): Sym {
  let n = base + "'";
  while (taken.has(n)) n += "'";
  taken.add(n);
  return n;
}
