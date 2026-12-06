/**
 * The string, char and int language from the original project.
 * Each statement ends with ";". Valid examples:
 *   string s;   string str = "Shyam";   string str = pqr + xyz;
 *   string str = "Shyam" + "Makwana";   char c;   char c = 'S';   int pos = pqr ? xyz;
 */

export type MiniKind = 'Keyword' | 'Identifier' | 'String value' | 'Char value' | 'String operator' | 'Position operator' | 'Assignment' | 'Semicolon';

export interface MiniToken {
  kind: MiniKind;
  text: string;
  line: number;
  col: number;
}

export interface Diagnostic {
  phase: 'Lexical' | 'Syntax' | 'Semantic';
  message: string;
  line: number;
  col: number;
}

export interface TreeNode {
  label: string;
  token?: MiniToken;
  children: TreeNode[];
}

export interface Statement {
  line: number;
  source: string;
  kind: string;
  tree: TreeNode;
  tac: string[];
}

export interface SymbolEntry {
  name: string;
  type: 'string' | 'char' | 'int';
  line: number;
}

export interface MiniResult {
  tokens: MiniToken[];
  statements: Statement[];
  errors: Diagnostic[];
  warnings: Diagnostic[];
  symbols: SymbolEntry[];
}

const KEYWORDS = new Set(['string', 'char', 'int']);

export function lexMini(src: string): { tokens: MiniToken[]; errors: Diagnostic[] } {
  const tokens: MiniToken[] = [];
  const errors: Diagnostic[] = [];
  const lines = src.split('\n');
  lines.forEach((text, li) => {
    const line = li + 1;
    let i = 0;
    const tok = (kind: MiniKind, len: number) => {
      tokens.push({ kind, text: text.slice(i, i + len), line, col: i + 1 });
      i += len;
    };
    while (i < text.length) {
      const rest = text.slice(i);
      const c = text[i];
      if (/\s/.test(c)) {
        i++;
        continue;
      }
      if (rest.startsWith('//')) break;
      let m = rest.match(/^[A-Za-z_]\w*/);
      if (m) {
        tok(KEYWORDS.has(m[0]) ? 'Keyword' : 'Identifier', m[0].length);
        continue;
      }
      if (c === '"' || c === '“' || c === '”') {
        m = rest.match(/^["“][^"“”]*["”]/);
        if (!m) {
          errors.push({ phase: 'Lexical', message: 'String value is never closed. Add a closing "', line, col: i + 1 });
          i = text.length;
          continue;
        }
        tok('String value', m[0].length);
        continue;
      }
      if (c === "'" || c === '‘' || c === '’') {
        m = rest.match(/^['‘’][^'‘’]*['‘’]/);
        if (!m) {
          errors.push({ phase: 'Lexical', message: "Char value is never closed. Add a closing '", line, col: i + 1 });
          i = text.length;
          continue;
        }
        if ([...m[0]].length !== 3) errors.push({ phase: 'Lexical', message: `A char value holds exactly one character, found ${m[0]}`, line, col: i + 1 });
        tok('Char value', m[0].length);
        continue;
      }
      if (rest.startsWith('<->')) {
        tok('String operator', 3);
        continue;
      }
      if (c === '+' || c === '-') {
        tok('String operator', 1);
        continue;
      }
      if (c === '?') {
        tok('Position operator', 1);
        continue;
      }
      if (c === '=') {
        tok('Assignment', 1);
        continue;
      }
      if (c === ';') {
        tok('Semicolon', 1);
        continue;
      }
      if (/\d/.test(c)) {
        const n = rest.match(/^\d+\w*/)![0];
        errors.push({ phase: 'Lexical', message: `"${n}" is not allowed here. Names start with a letter and values go in quotes`, line, col: i + 1 });
        i += n.length;
        continue;
      }
      errors.push({ phase: 'Lexical', message: `Unknown character "${c}"`, line, col: i + 1 });
      i++;
    }
  });
  return { tokens, errors };
}

class SyntaxError_ extends Error {
  constructor(public diag: Diagnostic) {
    super(diag.message);
  }
}

const describe = (t: MiniToken | undefined) => (t ? `${t.kind.toLowerCase()} "${t.text}"` : 'end of input');

export function compileMini(src: string): MiniResult {
  const { tokens, errors } = lexMini(src);
  const warnings: Diagnostic[] = [];
  const statements: Statement[] = [];
  const symbols: SymbolEntry[] = [];
  const srcLines = src.split('\n');
  let temp = 0;
  let p = 0;

  const peek = () => tokens[p];
  const leaf = (label: string, t: MiniToken): TreeNode => ({ label, token: t, children: [] });
  const fail = (expected: string): never => {
    const t = peek();
    const prev = tokens[p - 1];
    const at = t ?? (prev ? { line: prev.line, col: prev.col + prev.text.length } : { line: 1, col: 1 });
    throw new SyntaxError_({ phase: 'Syntax', message: `Expected ${expected} but found ${describe(t)}`, line: at.line, col: at.col });
  };
  const expect = (kind: MiniKind, label: string, text?: string): TreeNode => {
    const t = peek();
    const prev = tokens[p - 1];
    if (kind === 'Semicolon' && prev && (!t || t.line > prev.line))
      throw new SyntaxError_({ phase: 'Syntax', message: 'Missing ";" at the end of the statement', line: prev.line, col: prev.col + prev.text.length });
    if (!t || t.kind !== kind || (text && t.text !== text)) fail(text ? `"${text}"` : kind.toLowerCase());
    p++;
    return leaf(label, t);
  };

  const lookup = (t: MiniToken) => {
    const s = symbols.find((x) => x.name === t.text);
    if (!s) warnings.push({ phase: 'Semantic', message: `"${t.text}" is used before it is declared`, line: t.line, col: t.col });
    return s;
  };
  const needString = (t: MiniToken, why: string) => {
    const s = lookup(t);
    if (s && s.type !== 'string') errors.push({ phase: 'Semantic', message: `"${t.text}" is a ${s.type}, but ${why} needs a string`, line: t.line, col: t.col });
  };
  const T = () => `t${++temp}`;
  const value = (t: MiniToken) => t.text.replace(/^[“”]|[“”]$/g, '"').replace(/^[‘’]|[‘’]$/g, "'");

  function statement(): Statement {
    const first = peek();
    const typeTok = peek();
    if (!typeTok || typeTok.kind !== 'Keyword') fail('a type (string, char or int)');
    p++;
    const name = expect('Identifier', 'VARNAME');
    const tac: string[] = [];
    let kind = '';
    let rhs: TreeNode;
    const nameTok = name.token!;
    const assign = () => ({ label: 'ASSGN', children: [expect('Assignment', '')] });

    if (typeTok.text === 'string') {
      if (peek()?.kind === 'Assignment') {
        const a = assign();
        let str1: TreeNode;
        if (peek()?.kind === 'Identifier') {
          const l = expect('Identifier', 'VARNAME');
          const op = expect('String operator', '');
          const r = expect('Identifier', 'VARNAME');
          needString(l.token!, `"${op.token!.text}"`);
          needString(r.token!, `"${op.token!.text}"`);
          str1 = { label: 'STR1', children: [l, { label: 'SOP', children: [op] }, r] };
          const t = T();
          tac.push(`${t} = ${l.token!.text} ${op.token!.text} ${r.token!.text}`, `${nameTok.text} = ${t}`);
          kind = 'Valid string operation with variables';
        } else if (peek()?.kind === 'String value') {
          const v = expect('String value', 'VALUESTR');
          const t1 = T();
          tac.push(`${t1} = ${value(v.token!)}`);
          let str2: TreeNode = { label: 'STR2', children: [{ label: 'ε', children: [] }] };
          if (peek()?.kind === 'String operator') {
            const op = expect('String operator', '');
            const v2 = expect('String value', 'VALUESTR');
            str2 = { label: 'STR2', children: [{ label: 'SOP', children: [op] }, v2] };
            const t2 = T();
            const t3 = T();
            tac.push(`${t2} = ${value(v2.token!)}`, `${t3} = ${t1} ${op.token!.text} ${t2}`, `${nameTok.text} = ${t3}`);
            kind = 'Valid string operation with values';
          } else {
            tac.push(`${nameTok.text} = ${t1}`);
            kind = 'Valid string assignment';
          }
          str1 = { label: 'STR1', children: [v, str2] };
        } else str1 = fail('a variable name or a "string value"');
        rhs = { label: 'STR', children: [a, str1] };
      } else {
        rhs = { label: 'STR', children: [{ label: 'ε', children: [] }] };
        kind = 'Valid string declaration';
      }
    } else if (typeTok.text === 'char') {
      if (peek()?.kind === 'Assignment') {
        const a = assign();
        const v = expect('Char value', 'VALUECHAR');
        rhs = { label: 'CHAR', children: [a, { label: 'CHAR1', children: [v] }] };
        const t = T();
        tac.push(`${t} = ${value(v.token!)}`, `${nameTok.text} = ${t}`);
        kind = 'Valid char assignment';
      } else {
        rhs = { label: 'CHAR', children: [{ label: 'ε', children: [] }] };
        kind = 'Valid char declaration';
      }
    } else {
      const a = assign();
      const l = expect('Identifier', 'VARNAME');
      const op = expect('Position operator', '');
      const r = expect('Identifier', 'VARNAME');
      needString(l.token!, 'the "?" operator');
      needString(r.token!, 'the "?" operator');
      rhs = { label: 'INT', children: [a, { label: 'INT1', children: [l, { label: 'IOP', children: [op] }, r] }] };
      const t = T();
      tac.push(`${t} = ${l.token!.text} ? ${r.token!.text}`, `${nameTok.text} = ${t}`);
      kind = 'Valid position (?) operation';
    }
    const semi = expect('Semicolon', 'SEMICOLON');

    const prior = symbols.find((s) => s.name === nameTok.text);
    if (prior) errors.push({ phase: 'Semantic', message: `"${nameTok.text}" is already declared on line ${prior.line}`, line: nameTok.line, col: nameTok.col });
    else symbols.push({ name: nameTok.text, type: typeTok.text as SymbolEntry['type'], line: nameTok.line });

    const tree: TreeNode = {
      label: 'START',
      children: [{ label: 'EXPR', children: [leaf(`'${typeTok.text}'`, typeTok), name, rhs] }, semi],
    };
    return { line: first.line, source: srcLines[first.line - 1].trim(), kind, tree, tac };
  }

  while (p < tokens.length) {
    const start = p;
    try {
      statements.push(statement());
    } catch (e) {
      if (!(e instanceof SyntaxError_)) throw e;
      errors.push(e.diag);
      // Recover: skip to just past the next ";" or to a type keyword on a later line.
      const errLine = e.diag.line;
      if (p === start && tokens[p++].kind === 'Semicolon') continue;
      while (p < tokens.length) {
        const t = tokens[p];
        if (t.kind === 'Semicolon') {
          p++;
          break;
        }
        if (t.kind === 'Keyword' && t.line > errLine) break;
        p++;
      }
    }
  }
  errors.sort((a, b) => a.line - b.line || a.col - b.col);
  const badLines = new Set(errors.map((e) => e.line));
  for (const st of statements) if (badLines.has(st.line)) st.kind = 'Parsed, but this line has errors';
  return { tokens, statements, errors, warnings, symbols };
}
