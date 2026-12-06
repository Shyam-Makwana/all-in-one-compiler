# All In One Compiler

A set of compiler design tools that run in your browser. I started it as my bachelor's project, where each tool ran on a server with Python scripts and Flex and Yacc programs. Now everything runs in TypeScript on the page, so nothing is sent to a server.

Live: https://compiler.shyammakwana.com

## Features

* **First and Follow**: FIRST and FOLLOW sets for any context free grammar, with every pass shown.
* **Left recursion**: removes direct and indirect left recursion and shows each substitution.
* **Left factoring**: pulls out common prefixes until every alternative starts differently.
* **LL(1) parser**: builds the predictive parse table, highlights conflicts and traces a parse of your input move by move.
* **Tokenizer**: splits C code into lexemes with line and column for each token.
* **Mini compiler**: a small language I designed for strings, chars and ints. It shows tokens, a parse tree, a symbol table, three address code, and errors with line and column.
* **ASCII**: the full ASCII table in decimal, hex, octal and binary, plus a text converter.

Every tool has examples, a copy button and a shareable link that keeps your input.

### Grammar format

One rule per line, like `E -> E + T | T`. Put spaces between symbols. Write ε as `ε`, `eps` or `^`. A grammar written without spaces, like `E->TB`, is read one character per symbol.

### Mini compiler language

```
string s;
string str = "Shyam";
string str = pqr + xyz;
string str = "Shyam" + "Makwana";
char c;
char c = 'S';
int pos = pqr ? xyz;
```

## Run it

You need Node 24.

```
npm install
npm run dev      # http://localhost:5186
npm test
npm run build
```

## Deploy

It is a static site on Cloudflare Workers.

```
npm run deploy
```
