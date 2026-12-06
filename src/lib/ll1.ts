import { altToString, END, EPS, type Alt, type Grammar, type Sym } from './grammar';
import { computeFirstFollow, firstOfSeq, type FirstFollow, type Step } from './firstFollow';

export interface LL1Table {
  columns: Sym[];
  cells: Map<Sym, Map<Sym, Alt[]>>;
  conflicts: { nt: Sym; t: Sym; alts: Alt[] }[];
  ff: FirstFollow;
  steps: Step[];
}

export function buildLL1(g: Grammar): LL1Table {
  const ff = computeFirstFollow(g);
  const columns = [...g.terminals, END];
  const cells = new Map(g.nonterminals.map((n) => [n, new Map<Sym, Alt[]>()]));
  const steps: Step[] = [];
  const put = (a: Sym, t: Sym, alt: Alt) => {
    const row = cells.get(a)!;
    const list = row.get(t) ?? [];
    list.push(alt);
    row.set(t, list);
  };
  for (const a of g.nonterminals)
    for (const alt of g.rules.get(a)!) {
      const f = firstOfSeq(alt, ff.first, g);
      const lines: string[] = [];
      const viaFirst = [...f].filter((x) => x !== EPS);
      viaFirst.forEach((t) => put(a, t, alt));
      if (viaFirst.length) lines.push(`FIRST(${altToString(alt, g.mode)}) = { ${viaFirst.join(', ')} }, so put it under ${viaFirst.join(', ')}`);
      if (f.has(EPS)) {
        const fol = [...ff.follow.get(a)!];
        fol.forEach((t) => put(a, t, alt));
        lines.push(`It can derive ε, so also put it under FOLLOW(${a}) = { ${fol.join(', ')} }`);
      }
      steps.push({ title: `${a} → ${altToString(alt, g.mode)}`, lines });
    }
  const conflicts: LL1Table['conflicts'] = [];
  for (const a of g.nonterminals) for (const [t, alts] of cells.get(a)!) if (alts.length > 1) conflicts.push({ nt: a, t, alts });
  return { columns, cells, conflicts, ff, steps };
}

export interface TraceRow {
  stack: Sym[];
  input: Sym[];
  action: string;
  kind: 'expand' | 'match' | 'accept' | 'error';
}

export interface ParseTrace {
  rows: TraceRow[];
  accepted: boolean;
  error?: string;
}

export function tokenizeInput(text: string, g: Grammar): Sym[] {
  const t = text.trim();
  if (!t) return [];
  if (/\s/.test(t) || g.mode === 'spaced') return t.split(/\s+/);
  return [...t];
}

const MAX_STEPS = 500;

export function parseLL1(table: LL1Table, g: Grammar, tokens: Sym[]): ParseTrace {
  const stack: Sym[] = [END, g.start];
  const input = [...tokens, END];
  const rows: TraceRow[] = [];
  let ip = 0;
  const snap = (action: string, kind: TraceRow['kind']) => rows.push({ stack: [...stack], input: input.slice(ip), action, kind });
  let expandsSinceMatch = 0;
  const loopLimit = g.nonterminals.length * 4 + 10;
  for (let n = 0; n < MAX_STEPS; n++) {
    const top = stack[stack.length - 1];
    const a = input[ip];
    if (top === END && a === END) {
      snap('Accept', 'accept');
      return { rows, accepted: true };
    }
    if (!g.rules.has(top)) {
      if (top === a) {
        snap(`Match ${a}`, 'match');
        stack.pop();
        ip++;
        expandsSinceMatch = 0;
        continue;
      }
      const msg = top === END ? `Expected end of input but found "${a}"` : `Expected "${top}" but found "${a === END ? 'end of input' : a}"`;
      snap(msg, 'error');
      return { rows, accepted: false, error: `${msg} at token ${ip + 1}.` };
    }
    const alts = table.cells.get(top)!.get(a);
    if (!alts?.length) {
      const msg = `No rule for ${top} on "${a === END ? '$' : a}"`;
      snap(msg, 'error');
      return { rows, accepted: false, error: `${msg} at token ${ip + 1}. The table cell M[${top}, ${a}] is empty.` };
    }
    if (++expandsSinceMatch > loopLimit) {
      snap('Stopped: expanding forever without reading input', 'error');
      return { rows, accepted: false, error: `The parser kept expanding ${top} without reading any input. This happens with left recursive grammars.` };
    }
    const alt = alts[0];
    snap(`${top} → ${altToString(alt, g.mode)}${alts.length > 1 ? '  (conflict, used the first rule)' : ''}`, 'expand');
    stack.pop();
    for (let i = alt.length - 1; i >= 0; i--) stack.push(alt[i]);
  }
  return { rows, accepted: false, error: `Stopped after ${MAX_STEPS} steps. The grammar may loop on this input.` };
}
