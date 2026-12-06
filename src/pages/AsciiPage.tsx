import { CopyButtons, PageHead, Presets, Section, Status, shareLink, useQueryState, type Preset } from '../components/ui';

const CONTROL = 'NUL SOH STX ETX EOT ENQ ACK BEL BS TAB LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US'.split(' ');
const nameOf = (n: number) => (n < 32 ? CONTROL[n] : n === 32 ? 'Space' : n === 127 ? 'DEL' : String.fromCharCode(n));

interface Row {
  key: string;
  dec: number;
  hex: string;
  oct: string;
  bin: string;
  chr: string;
}

const row = (n: number, key = String(n)): Row => ({
  key,
  dec: n,
  hex: n.toString(16).toUpperCase().padStart(2, '0'),
  oct: n.toString(8).padStart(3, '0'),
  bin: n.toString(2).padStart(n > 255 ? 16 : 8, '0'),
  chr: nameOf(n),
});

const ALL_ROWS = Array.from({ length: 128 }, (_, n) => row(n));

const PRESETS: Preset[] = [
  { name: 'Hello', values: { t: 'Hello' } },
  { name: 'Digits', values: { t: '0123456789' } },
  { name: 'Operators', values: { t: '+-*/=<>!&|' } },
];

function matches(r: Row, q: string): boolean {
  const s = q.trim();
  if (!s) return true;
  if (s.length === 1) return r.chr === s || r.dec === s.charCodeAt(0);
  const l = s.toLowerCase();
  return String(r.dec) === s || r.hex.toLowerCase() === l.replace(/^0x/, '') || r.chr.toLowerCase() === l;
}

function AsciiTable({ rows, hit }: { rows: Row[]; hit?: (r: Row) => boolean }) {
  return (
    <div className="scroll-x">
      <table className="ascii mono">
        <thead>
          <tr>
            <th scope="col">Char</th>
            <th scope="col">Dec</th>
            <th scope="col">Hex</th>
            <th scope="col">Oct</th>
            <th scope="col">Binary</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={hit?.(r) ? 'hit' : undefined}>
              <td className="chr">{r.chr}</td>
              <td>{r.dec}</td>
              <td>{r.hex}</td>
              <td>{r.oct}</td>
              <td>{r.bin}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AsciiPage() {
  const [text, setText] = useQueryState('t', 'Hello');
  const [q, setQ] = useQueryState('q', '');
  const chars = [...text];
  const converted = chars.map((c, i) => row(c.codePointAt(0)!, `${i}`));
  const nonAscii = converted.some((r) => r.dec > 127);
  const filtered = ALL_ROWS.filter((r) => matches(r, q));

  return (
    <>
      <PageHead title="ASCII">
        Every character a computer stores is a number. Here are the 128 ASCII codes in four bases, and a converter for your own text.
      </PageHead>
      <div className="workbench">
        <div className="stack">
          <div className="sheet">
            <Presets presets={PRESETS} current={{ t: text }} onPick={(p) => setText(p.values.t)} />
            <div className="field">
              <label htmlFor="t">Text to convert</label>
              <input id="t" type="text" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
            </div>
            <CopyButtons
              text={() => converted.map((r) => `${r.chr}\t${r.dec}\t0x${r.hex}\t${r.oct}\t${r.bin}`).join('\n')}
              link={() => shareLink({ t: text, q })}
            />
          </div>
          <Section title="Your text" sub={chars.length ? `${chars.length} characters` : undefined}>
            {chars.length === 0 ? (
              <Status tone="info">Type some text above to see its codes.</Status>
            ) : (
              <div className="stack">
                {nonAscii && <Status tone="bad">Some characters are outside ASCII. Their Unicode code point is shown instead.</Status>}
                <AsciiTable rows={converted} />
              </div>
            )}
          </Section>
        </div>
        <Section title="ASCII table" sub={`${filtered.length} of 128`}>
          <div className="field">
            <label htmlFor="q">Find a code</label>
            <input id="q" type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A, 65, 0x41 or LF" spellCheck={false} autoComplete="off" />
          </div>
          <div className="field">
            {filtered.length ? (
              <AsciiTable rows={filtered} hit={q.trim() ? () => true : undefined} />
            ) : (
              <Status tone="info">No code matches "{q}". Try a character, a decimal number, a hex value like 0x41, or a name like ESC.</Status>
            )}
          </div>
        </Section>
      </div>
    </>
  );
}
