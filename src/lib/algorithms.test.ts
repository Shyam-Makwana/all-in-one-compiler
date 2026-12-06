import { describe, expect, it } from 'vitest';
import { grammarToString, parseGrammar, type Grammar } from './grammar';
import { computeFirstFollow } from './firstFollow';
import { hasLeftRecursion, leftFactor, removeLeftRecursion } from './transform';
import { buildLL1, parseLL1, tokenizeInput } from './ll1';
import { tokenizeC } from './tokenizer';
import { compileMini } from './mini';

const g = (text: string): Grammar => {
  const r = parseGrammar(text);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.grammar;
};
const set = (s: Set<string> | undefined) => [...(s ?? [])].sort();

const EXPR_LL1 = `E -> T E'
E' -> + T E' | ε
T -> F T'
T' -> * F T' | ε
F -> ( E ) | id`;

describe('parseGrammar', () => {
  it('reads spaced grammars and finds terminals', () => {
    const gr = g(EXPR_LL1);
    expect(gr.mode).toBe('spaced');
    expect(gr.start).toBe('E');
    expect(gr.nonterminals).toEqual(['E', "E'", 'T', "T'", 'F']);
    expect(gr.terminals.sort()).toEqual(['(', ')', '*', '+', 'id']);
  });

  it('reads the compact format of the original project', () => {
    const gr = g('E->TB\nB->+TB|^\nT->FY\nY->*FY|^\nF->a|(E)');
    expect(gr.mode).toBe('compact');
    expect(gr.rules.get('B')).toEqual([['+', 'T', 'B'], []]);
  });

  it('merges repeated left sides and reports bad lines', () => {
    expect(g('A -> a\nA -> b').rules.get('A')).toEqual([['a'], ['b']]);
    const bad = parseGrammar('A -> a\nB a b');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors[0].line).toBe(2);
    expect(parseGrammar('  ').ok).toBe(false);
  });
});

describe('FIRST and FOLLOW', () => {
  it('matches the Dragon Book expression grammar', () => {
    const gr = g(EXPR_LL1);
    const { first, follow } = computeFirstFollow(gr);
    expect(set(first.get('E'))).toEqual(['(', 'id']);
    expect(set(first.get("E'"))).toEqual(['+', 'ε']);
    expect(set(first.get("T'"))).toEqual(['*', 'ε']);
    expect(set(follow.get('E'))).toEqual(['$', ')']);
    expect(set(follow.get("E'"))).toEqual(['$', ')']);
    expect(set(follow.get('T'))).toEqual(['$', ')', '+']);
    expect(set(follow.get("T'"))).toEqual(['$', ')', '+']);
    expect(set(follow.get('F'))).toEqual(['$', ')', '*', '+']);
  });

  it('handles chains of nullable nonterminals', () => {
    const gr = g('S -> A B C d\nA -> a | ε\nB -> b | ε\nC -> c | ε');
    const { first, follow } = computeFirstFollow(gr);
    expect(set(first.get('S'))).toEqual(['a', 'b', 'c', 'd']);
    expect(set(follow.get('A'))).toEqual(['b', 'c', 'd']);
    expect(set(follow.get('C'))).toEqual(['d']);
  });

  it('works on left recursive grammars without looping', () => {
    const { first, follow } = computeFirstFollow(g('E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id'));
    expect(set(first.get('E'))).toEqual(['(', 'id']);
    expect(set(follow.get('F'))).toEqual(['$', ')', '*', '+']);
  });
});

describe('left recursion', () => {
  it('removes immediate left recursion from the expression grammar', () => {
    const r = removeLeftRecursion(g('E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id'));
    expect(r.changed).toBe(true);
    expect(grammarToString(r.grammar)).toBe(EXPR_LL1.replace(/ε/g, 'ε'));
  });

  it('removes indirect left recursion (Dragon Book example 4.20)', () => {
    const before = g('S -> A a | b\nA -> A c | S d | ε');
    expect(hasLeftRecursion(before)).toEqual(['S', 'A']);
    const r = removeLeftRecursion(before);
    expect(grammarToString(r.grammar)).toBe("S -> A a | b\nA -> b d A' | A'\nA' -> c A' | a d A' | ε");
    expect(hasLeftRecursion(r.grammar)).toEqual([]);
  });

  it('handles the compact single rule of the original project', () => {
    const r = removeLeftRecursion(g('A->Aa|b'));
    expect(grammarToString(r.grammar)).toBe("A -> bA'\nA' -> aA' | ε");
  });

  it('leaves a grammar without left recursion alone', () => {
    expect(removeLeftRecursion(g(EXPR_LL1)).changed).toBe(false);
  });
});

describe('left factoring', () => {
  it('factors the dangling else grammar', () => {
    const r = leftFactor(g('S -> i E t S | i E t S e S | a\nE -> b'));
    expect(grammarToString(r.grammar)).toBe("S -> i E t S S' | a\nS' -> ε | e S\nE -> b");
  });

  it('factors repeatedly until no common prefixes remain', () => {
    const r = leftFactor(g('A -> a b c | a b d | a e | f'));
    expect(grammarToString(r.grammar)).toBe("A -> a A' | f\nA' -> b A'' | e\nA'' -> c | d");
  });

  it('handles the compact example of the original project', () => {
    expect(grammarToString(leftFactor(g('A->aB|aC')).grammar)).toBe("A -> aA'\nA' -> B | C");
  });

  it('reports when nothing needs factoring', () => {
    expect(leftFactor(g(EXPR_LL1)).changed).toBe(false);
  });
});

describe('LL(1)', () => {
  it('builds a conflict free table and parses id + id * id', () => {
    const gr = g(EXPR_LL1);
    const t = buildLL1(gr);
    expect(t.conflicts).toEqual([]);
    expect(t.cells.get("E'")!.get(')')).toEqual([[]]);
    expect(t.cells.get('F')!.get('id')).toEqual([['id']]);
    const trace = parseLL1(t, gr, tokenizeInput('id + id * id', gr));
    expect(trace.accepted).toBe(true);
    expect(trace.rows.at(-1)!.kind).toBe('accept');
    expect(trace.rows.filter((r) => r.kind === 'match')).toHaveLength(5);
  });

  it('rejects bad input with a clear error', () => {
    const gr = g(EXPR_LL1);
    const trace = parseLL1(buildLL1(gr), gr, tokenizeInput('id + * id', gr));
    expect(trace.accepted).toBe(false);
    expect(trace.error).toMatch(/No rule for T on "\*"/);
  });

  it('finds the conflict in the dangling else grammar', () => {
    const gr = g("S -> i E t S S' | a\nS' -> e S | ε\nE -> b");
    const t = buildLL1(gr);
    expect(t.conflicts.map((c) => `${c.nt},${c.t}`)).toEqual(["S',e"]);
  });

  it('finds FIRST/FIRST conflicts in left recursive grammars', () => {
    const t = buildLL1(g('E -> E + T | T\nT -> id'));
    expect(t.conflicts.map((c) => `${c.nt},${c.t}`)).toEqual(['E,id']);
  });

  it('stops quickly when a left recursive grammar expands forever', () => {
    const gr = g('E -> E + T | T\nT -> id');
    const trace = parseLL1(buildLL1(gr), gr, tokenizeInput('id + id', gr));
    expect(trace.accepted).toBe(false);
    expect(trace.rows.length).toBeLessThan(30);
    expect(trace.error).toMatch(/left recursive/);
  });
});

describe('C tokenizer', () => {
  it('splits a declaration into lexemes', () => {
    const { tokens, errors } = tokenizeC('int a[10];');
    expect(errors).toEqual([]);
    expect(tokens.map((t) => [t.kind, t.lexeme])).toEqual([
      ['Keyword', 'int'], ['Identifier', 'a'], ['Separator', '['], ['Integer', '10'], ['Separator', ']'], ['Separator', ';'],
    ]);
  });

  it('takes the longest operator and tracks line and column', () => {
    const { tokens } = tokenizeC('#include <stdio.h>\nif (x >= 1.5e3 && y != \'c\') x += "hi";');
    expect(tokens[0].kind).toBe('Preprocessor');
    const ge = tokens.find((t) => t.lexeme === '>=')!;
    expect([ge.kind, ge.line, ge.col]).toEqual(['Relational operator', 2, 7]);
    expect(tokens.find((t) => t.lexeme === '1.5e3')!.kind).toBe('Float');
    expect(tokens.find((t) => t.lexeme === '+=')!.kind).toBe('Assignment operator');
    expect(tokens.find((t) => t.lexeme === "'c'")!.kind).toBe('Char literal');
  });

  it('reports bad input', () => {
    const { errors } = tokenizeC('int 9x = "oops;\n@');
    expect(errors.map((e) => e.line)).toEqual([1, 1, 2]);
  });
});

describe('mini compiler', () => {
  it('accepts every example sentence from the original spec', () => {
    const src = `string pqr;
string xyz;
string s;
string str = "Shyam";
string sum = pqr + xyz;
string full = "Shyam" + "Makwana";
char c;
char d = 'S';
int pos = pqr ? xyz;`;
    const r = compileMini(src);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.statements.map((s) => s.kind)).toEqual([
      'Valid string declaration', 'Valid string declaration', 'Valid string declaration', 'Valid string assignment',
      'Valid string operation with variables', 'Valid string operation with values', 'Valid char declaration',
      'Valid char assignment', 'Valid position (?) operation',
    ]);
    expect(r.statements[5].tac).toEqual(['t3 = "Shyam"', 't4 = "Makwana"', 't5 = t3 + t4', 'full = t5']);
    expect(r.symbols).toHaveLength(9);
  });

  it('reports syntax errors with line and column and keeps going', () => {
    const r = compileMini('string s = ;\nchar c = \'S\'\nint n = a ? b;');
    expect(r.errors.map((e) => [e.phase, e.line, e.col])).toEqual([
      ['Syntax', 1, 12],
      ['Syntax', 2, 13],
    ]);
    expect(r.errors[1].message).toBe('Missing ";" at the end of the statement');
    expect(r.statements.map((s) => s.line)).toEqual([3]);
  });

  it('reports lexical and semantic errors', () => {
    const r = compileMini("char c = 'AB';\nchar c;\nint p = c ? c;\nstring s = x + y;");
    expect(r.errors.map((e) => e.phase)).toEqual(['Lexical', 'Semantic', 'Semantic', 'Semantic']);
    expect(r.warnings.map((w) => w.message)).toEqual(['"x" is used before it is declared', '"y" is used before it is declared']);
  });

  it('flags a missing semicolon at the end of input', () => {
    const r = compileMini('string s');
    expect(r.errors[0]).toMatchObject({ phase: 'Syntax', line: 1, col: 9 });
  });
});
