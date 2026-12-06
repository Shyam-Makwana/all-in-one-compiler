export type TokenKind =
  | 'Keyword'
  | 'Identifier'
  | 'Integer'
  | 'Float'
  | 'Char literal'
  | 'String literal'
  | 'Arithmetic operator'
  | 'Relational operator'
  | 'Logical operator'
  | 'Bitwise operator'
  | 'Assignment operator'
  | 'Other operator'
  | 'Separator'
  | 'Preprocessor'
  | 'Comment';

export interface Token {
  kind: TokenKind;
  lexeme: string;
  line: number;
  col: number;
}

export interface LexError {
  message: string;
  line: number;
  col: number;
}

export const C_KEYWORDS = new Set(
  'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while _Bool _Complex bool true false'.split(' '),
);

// Longest operators first so the scanner always takes the longest match.
const OPERATORS: [string, TokenKind][] = [
  ['<<=', 'Assignment operator'], ['>>=', 'Assignment operator'], ['...', 'Separator'],
  ['++', 'Arithmetic operator'], ['--', 'Arithmetic operator'], ['->', 'Other operator'],
  ['==', 'Relational operator'], ['!=', 'Relational operator'], ['<=', 'Relational operator'], ['>=', 'Relational operator'],
  ['&&', 'Logical operator'], ['||', 'Logical operator'],
  ['<<', 'Bitwise operator'], ['>>', 'Bitwise operator'],
  ['+=', 'Assignment operator'], ['-=', 'Assignment operator'], ['*=', 'Assignment operator'], ['/=', 'Assignment operator'],
  ['%=', 'Assignment operator'], ['&=', 'Assignment operator'], ['|=', 'Assignment operator'], ['^=', 'Assignment operator'],
  ['+', 'Arithmetic operator'], ['-', 'Arithmetic operator'], ['*', 'Arithmetic operator'], ['/', 'Arithmetic operator'], ['%', 'Arithmetic operator'],
  ['<', 'Relational operator'], ['>', 'Relational operator'],
  ['!', 'Logical operator'], ['&', 'Bitwise operator'], ['|', 'Bitwise operator'], ['^', 'Bitwise operator'], ['~', 'Bitwise operator'],
  ['=', 'Assignment operator'], ['?', 'Other operator'], [':', 'Other operator'], ['.', 'Other operator'],
  [';', 'Separator'], [',', 'Separator'], ['(', 'Separator'], [')', 'Separator'], ['{', 'Separator'], ['}', 'Separator'], ['[', 'Separator'], [']', 'Separator'],
];

export function tokenizeC(src: string): { tokens: Token[]; errors: LexError[] } {
  const tokens: Token[] = [];
  const errors: LexError[] = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const advance = (n: number) => {
    for (let k = 0; k < n; k++) {
      if (src[i] === '\n') {
        line++;
        col = 1;
      } else col++;
      i++;
    }
  };
  const push = (kind: TokenKind, len: number) => {
    tokens.push({ kind, lexeme: src.slice(i, i + len), line, col });
    advance(len);
  };
  const atLineStart = () => /^[ \t]*$/.test(src.slice(src.lastIndexOf('\n', i - 1) + 1, i));

  while (i < src.length) {
    const rest = src.slice(i);
    const c = src[i];
    if (/\s/.test(c)) {
      advance(1);
      continue;
    }
    if (c === '#' && atLineStart()) {
      push('Preprocessor', rest.match(/^#[^\n]*/)![0].length);
      continue;
    }
    if (rest.startsWith('//')) {
      push('Comment', rest.match(/^\/\/[^\n]*/)![0].length);
      continue;
    }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2);
      if (end < 0) {
        errors.push({ message: 'Comment is never closed with */', line, col });
        push('Comment', rest.length);
      } else push('Comment', end + 2);
      continue;
    }
    let m = rest.match(/^[A-Za-z_]\w*/);
    if (m) {
      push(C_KEYWORDS.has(m[0]) ? 'Keyword' : 'Identifier', m[0].length);
      continue;
    }
    m = rest.match(/^(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?[fFlL]?|^\d+[eE][+-]?\d+[fFlL]?/);
    if (m) {
      push('Float', m[0].length);
      continue;
    }
    m = rest.match(/^(?:0[xX][0-9a-fA-F]+|\d+)[uUlL]*/);
    if (m) {
      const bad = rest.slice(m[0].length).match(/^[A-Za-z_]\w*/);
      if (bad) {
        errors.push({ message: `"${m[0] + bad[0]}" is not a valid number or identifier`, line, col });
        advance(m[0].length + bad[0].length);
        continue;
      }
      push('Integer', m[0].length);
      continue;
    }
    if (c === '"' || c === "'") {
      m = rest.match(c === '"' ? /^"(?:[^"\\\n]|\\.)*"/ : /^'(?:[^'\\\n]|\\.)*'/);
      if (!m) {
        errors.push({ message: `${c === '"' ? 'String' : 'Character'} literal is never closed`, line, col });
        advance(rest.match(/^[^\n]*/)![0].length);
        continue;
      }
      if (c === "'" && m[0].length === 2) errors.push({ message: 'Empty character literal', line, col });
      push(c === '"' ? 'String literal' : 'Char literal', m[0].length);
      continue;
    }
    const op = OPERATORS.find(([o]) => rest.startsWith(o));
    if (op) {
      push(op[1], op[0].length);
      continue;
    }
    errors.push({ message: `Unexpected character "${c}"`, line, col });
    advance(1);
  }
  return { tokens, errors };
}
