import { altToString, buildGrammar, freshName, same, type Alt, type Grammar, type Sym } from './grammar';
import type { Step } from './firstFollow';

export interface TransformResult {
  grammar: Grammar;
  changed: boolean;
  steps: Step[];
  warnings: string[];
}

const cloneRules = (g: Grammar) => new Map([...g.rules].map(([k, v]) => [k, v.map((a) => [...a])]));

/** Inserts `name` right after `after` so new rules sit next to the rule they came from. */
function insertAfter(rules: Map<Sym, Alt[]>, after: Sym, name: Sym, alts: Alt[]): Map<Sym, Alt[]> {
  const out = new Map<Sym, Alt[]>();
  for (const [k, v] of rules) {
    out.set(k, v);
    if (k === after) out.set(name, alts);
  }
  return out;
}

const show = (a: Sym, alts: Alt[], mode: Grammar['mode']) => `${a} → ${alts.map((x) => altToString(x, mode)).join(' | ')}`;

/** Nonterminals reachable from `from` through the leftmost symbol of some alternative. */
function leftReach(rules: Map<Sym, Alt[]>, from: Sym): Set<Sym> {
  const seen = new Set<Sym>();
  const stack = [from];
  while (stack.length) {
    const x = stack.pop()!;
    for (const alt of rules.get(x) ?? []) {
      const h = alt[0];
      if (h !== undefined && rules.has(h) && !seen.has(h)) {
        seen.add(h);
        stack.push(h);
      }
    }
  }
  return seen;
}

export function hasLeftRecursion(g: Grammar): Sym[] {
  return g.nonterminals.filter((n) => leftReach(g.rules, n).has(n));
}

export function removeLeftRecursion(g: Grammar): TransformResult {
  let rules = cloneRules(g);
  const steps: Step[] = [];
  const warnings: string[] = [];
  const recursive = hasLeftRecursion(g);
  if (!recursive.length) return { grammar: g, changed: false, steps: [{ title: 'Check', lines: ['No nonterminal can derive itself as its leftmost symbol, so there is no left recursion to remove.'] }], warnings };

  steps.push({ title: 'Check', lines: [`Left recursive: ${recursive.join(', ')}`, `Process nonterminals in this order: ${g.nonterminals.join(', ')}`] });
  const nullable = g.nonterminals.filter((n) => (g.rules.get(n) ?? []).some((a) => a.length === 0));
  if (nullable.length) warnings.push(`${nullable.join(', ')} can derive ε. Left recursion hidden behind an ε rule is not removed.`);

  const taken = new Set<Sym>([...g.nonterminals, ...g.terminals]);
  const order = [...g.nonterminals];
  for (let i = 0; i < order.length; i++) {
    const ai = order[i];
    const lines: string[] = [];
    for (let j = 0; j < i; j++) {
      const aj = order[j];
      const alts = rules.get(ai)!;
      if (!alts.some((a) => a[0] === aj)) continue;
      // Only expand when Aj leads back to Ai; otherwise the substitution adds noise without removing recursion.
      if (!leftReach(rules, aj).has(ai)) continue;
      const next: Alt[] = [];
      for (const a of alts) {
        if (a[0] !== aj) next.push(a);
        else for (const d of rules.get(aj)!) next.push([...d, ...a.slice(1)]);
      }
      rules.set(ai, dedupe(next));
      lines.push(`Substitute ${aj} into ${ai}: ${show(ai, rules.get(ai)!, g.mode)}`);
    }

    const alts = rules.get(ai)!;
    const rec = alts.filter((a) => a[0] === ai);
    if (rec.length) {
      const loops = rec.filter((a) => a.length === 1);
      if (loops.length) lines.push(`Drop ${ai} → ${ai}, it derives nothing new.`);
      const alphas = rec.filter((a) => a.length > 1).map((a) => a.slice(1));
      const betas = alts.filter((a) => a[0] !== ai);
      if (alphas.length) {
        const ap = freshName(ai, taken);
        if (!betas.length) warnings.push(`${ai} has no alternative that ends the recursion, so it derives no finite string.`);
        const newA = (betas.length ? betas : [[]]).map((b) => [...b, ap]);
        const newAp = [...alphas.map((a) => [...a, ap]), []];
        rules.set(ai, newA);
        rules = insertAfter(rules, ai, ap, newAp);
        order.splice(i + 1, 0, ap);
        i++;
        lines.push(`Remove immediate left recursion in ${ai}:`, show(ai, newA, g.mode), show(ap, newAp, g.mode));
      } else rules.set(ai, betas);
    }
    if (lines.length) steps.push({ title: `Rule ${ai}`, lines });
  }
  return { grammar: buildGrammar(g.start, rules, g.mode), changed: true, steps, warnings };
}

function dedupe(alts: Alt[]): Alt[] {
  const out: Alt[] = [];
  for (const a of alts) if (!out.some((b) => same(a, b))) out.push(a);
  return out;
}

function commonPrefix(alts: Alt[]): Alt {
  const p: Alt = [];
  for (let i = 0; alts.every((a) => i < a.length && a[i] === alts[0][i]); i++) p.push(alts[0][i]);
  return p;
}

export function leftFactor(g: Grammar): TransformResult {
  let rules = cloneRules(g);
  const steps: Step[] = [];
  const taken = new Set<Sym>([...g.nonterminals, ...g.terminals]);
  const queue = [...g.nonterminals];
  let changed = false;
  for (let guard = 0; queue.length && guard < 500; guard++) {
    const a = queue[0];
    const alts = rules.get(a)!;
    const groups = new Map<Sym, Alt[]>();
    for (const alt of alts) if (alt.length) groups.set(alt[0], [...(groups.get(alt[0]) ?? []), alt]);
    let best: Alt | null = null;
    let bestGroup: Alt[] = [];
    for (const grp of groups.values()) {
      if (grp.length < 2) continue;
      const p = commonPrefix(grp);
      if (!best || p.length > best.length) {
        best = p;
        bestGroup = grp;
      }
    }
    if (!best) {
      queue.shift();
      continue;
    }
    changed = true;
    const ap = freshName(a, taken);
    const suffixes = dedupe(bestGroup.map((x) => x.slice(best!.length)));
    const firstIdx = alts.indexOf(bestGroup[0]);
    const kept = alts.filter((x) => !bestGroup.includes(x));
    kept.splice(Math.min(firstIdx, kept.length), 0, [...best, ap]);
    rules.set(a, kept);
    rules = insertAfter(rules, a, ap, suffixes);
    queue.splice(1, 0, ap);
    steps.push({
      title: `Factor ${a}`,
      lines: [
        `${bestGroup.length} alternatives start with "${altToString(best, g.mode)}"`,
        show(a, kept, g.mode),
        show(ap, suffixes, g.mode),
      ],
    });
  }
  if (!changed) steps.push({ title: 'Check', lines: ['No two alternatives of the same nonterminal share a first symbol, so nothing needs factoring.'] });
  return { grammar: buildGrammar(g.start, rules, g.mode), changed, steps, warnings: [] };
}
