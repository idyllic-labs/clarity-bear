/* Draws the pictures in the README from the library and from a real run of the
   terminal version, so the words and numbers in them are the ones it gives.
   bun assets/draw.ts */
import { idea, interviewer, type Interview, type Mark } from "clarity-bear";

const INK = { ground: "#0f1012", panel: "#17181c", lift: "#2b2c33", frost: "#565a66", text: "#f1efe8", body: "#b4b8c1", bone: "#f1efe8", dark: "#17181c", blue: "#8fb8ff", pink: "#ffaab3" };
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const n = (v: number) => +v.toFixed(2);
const text = (x: number, y: number, s: string, fill = INK.text, more = "") => `<text x="${n(x)}" y="${n(y)}" fill="${fill}" ${more}>${safe(s)}</text>`;
const box = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}" ${more}/>`;
const bold = `font-weight="700"`;
const page = (w: number, h: number, size: number, title: string, about: string, body: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.ceil(h)}" font-family="${FONT}" font-size="${size}" role="img"><title>${title}</title><desc>${about}</desc>\n<defs><filter id="blur" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="3.6"/></filter></defs>\n${box(0, 0, w, h, 20, INK.ground)}\n${body.join("\n")}\n</svg>\n`;
const save = (name: string, svg: string) => Bun.write(new URL(name, import.meta.url), svg);
const loose = (m: Mark) => m.kind === "vague" || m.kind === "guess";

/** Breaks a line between words and keeps the place of each piece. */
function wrap(s: string, wide: number): { at: number; s: string }[] {
  const out: { at: number; s: string }[] = [];
  let at = 0;
  while (at < s.length) {
    let end = Math.min(s.length, at + wide);
    if (end < s.length && s[end] !== " ") { const gap = s.lastIndexOf(" ", end); if (gap > at) end = gap; }
    out.push({ at, s: s.slice(at, end) }); at = end; while (s[at] === " ") at++;
  }
  return out;
}

const c = interviewer(idea);
const talk = (...said: [string, string][]) => said.reduce<Interview>((iv, [id, t]) => c.answer(iv, id, t), c.start("Something to help with the food we throw away at the café."));
const vague: [string, string][] = [["who", "Everyone who hates waste."], ["proof", "People would love it."]];
const half: [string, string][] = [...vague, ["who", "Dana Reyes, who closes the café on Pine Street."], ["trouble", "Last Tuesday Dana threw out 14 croissants at closing."], ["today", "They sort of deal with it."]];
const done: [string, string][] = [...half, ["today", "Every night Dana spends 20 minutes calling the shelter."], ["proof", "The bin goes from 14 croissants a night to 3, counted on June 1."], ["when", "In two weeks."], ["step", "Tomorrow Dana writes the count on the whiteboard."]];
const moments = [{ name: "Two vague answers", iv: talk(...vague) }, { name: "Three answers later", iv: talk(...half) }, { name: "Finished, one blank", iv: c.leaveBlank(talk(...done), "limits") }];

/** The words of one line, marked, and the glass over them. */
function pane(iv: Interview, id: string, x: number, y: number, w: number, h: number, size: number, overhang: number): string[] {
  const r = c.read(iv).readings.find((k) => k.subject.id === id)!, out: string[] = [], said = r.sources.map((q) => q.quote).join(" "), cw = size * 0.6, lh = size * 1.3;
  const marks = c.marks(iv, said), lines = wrap(said, Math.floor((w - 24) / cw)), top = y + (h - lines.length * lh) / 2;
  lines.forEach((l, i) => {
    for (const m of marks) {
      const a = Math.max(m.start, l.at), b = Math.min(m.end, l.at + l.s.length);
      if (b > a && m.kind !== "event" && m.kind !== "limit") out.push(box(x + 12 + (a - l.at) * cw - 2, top + i * lh + 1, (b - a) * cw + 4, lh - 2, 4, loose(m) ? INK.pink : INK.blue));
    }
    out.push(text(x + 12, top + i * lh + size, l.s, INK.dark, `textLength="${n(l.s.length * cw)}" lengthAdjust="spacingAndGlyphs"`));
  });
  if (iv.blank.includes(id) && !said) return [`<path d="M${x + 12} ${y + h / 2 + 8} H${x + w - 14}" stroke="#8d8a80" stroke-width="2"/>`];
  const words = r.clarity < 0.9 ? [`<g filter="url(#blur)">`, ...out, "</g>"] : out;
  return [...words, ...(r.clarity < 0.99 ? [box(x - overhang, y, w + overhang * 2, h, 9, INK.frost, `opacity="${n(0.25 + 0.75 * (1 - r.clarity))}"`)] : [])];
}

{ // One brief at three moments, side by side, and one above another for phones.
  const about = moments.map((m) => `${m.name}: ${c.read(m.iv).clear} percent clear.`).join(" ") + " The subject left blank stays an empty line in the finished brief.";
  const L = 118, W = 238, G = 14, S = 15, H = 74, out: string[] = [];
  moments.forEach((m, i) => { const x = L + i * (W + G); out.push(text(x + 4, 42, m.name, INK.text, bold), text(x + 4, 70, `${c.read(m.iv).clear}% clear`, INK.body), box(x, 90, W, 7 * (H + 6) + 14, 12, INK.bone)); });
  idea.subjects.forEach((s, j) => {
    const y = 100 + j * (H + 6);
    wrap(s.line, 11).forEach((l, k, all) => out.push(text(16, y + H / 2 + 5 + (k - (all.length - 1) / 2) * 20, l.s, INK.body)));
    moments.forEach((m, i) => out.push(...pane(m.iv, s.id, L + i * (W + G), y, W, H, S, 4)));
  });
  await save("brief.svg", page(890, 100 + 7 * (H + 6) + 24, S, "One brief at three moments", about, out));

  const N = 480, nl = 118, nw = N - nl - 20, narrow: string[] = [];
  let y = 0;
  for (const m of moments) {
    narrow.push(text(20, y + 42, m.name, INK.text, `${bold} font-size="20"`), text(N - 20, y + 42, `${c.read(m.iv).clear}% clear`, INK.body, `font-size="20" text-anchor="end"`)); y += 60;
    narrow.push(box(nl, y, nw, 7 * 54 + 8, 12, INK.bone));
    idea.subjects.forEach((s, j) => { const at = y + 6 + j * 54; wrap(s.line, 10).forEach((l, k, all) => narrow.push(text(20, at + 30 + (k - (all.length - 1) / 2) * 18, l.s, INK.body))); narrow.push(...pane(m.iv, s.id, nl, at, nw, 50, 15, 5)); });
    y += 7 * 54 + 14;
  }
  await save("brief-narrow.svg", page(N, y + 12, 15, "One brief at three moments", about, narrow));
}

{ // What happens to one answer.
  const W = 880, out: string[] = [], P = 20, said = "Dana Reyes closes the café.", iv = talk(...vague.slice(1), ["who", said]), state = c.read(iv), who = state.readings[0], size = 20, cw = 12;
  const card = (y: number, h: number, title: string) => out.push(box(P, y, W - P * 2, h, 16, INK.panel), text(44, y + 40, title, INK.body));
  const down = (y: number) => out.push(`<path d="M${W / 2} ${y} v22" stroke="${INK.lift}" stroke-width="6" stroke-linecap="round"/>`);
  card(20, 112, "You answer “Who is it for?”");
  for (const m of c.marks(iv, said)) if (m.kind !== "event") out.push(box(44 + m.start * cw - 3, 81, (m.end - m.start) * cw + 6, 30, 6, INK.blue));
  let at = 0;
  for (const m of [...c.marks(iv, said).filter((k) => k.kind !== "event"), { start: said.length, end: said.length }]) { out.push(text(44 + at * cw, 103, said.slice(at, m.start), INK.text, `xml:space="preserve"`)); out.push(text(44 + m.start * cw, 103, said.slice(m.start, m.end), INK.dark)); at = m.end; }
  out.push(text(44 + (said.length + 3) * cw, 103, c.marks(iv, said).filter((k) => k.kind !== "event").map((m) => (m.kind === "person" ? "a name" : `a ${m.kind}`)).join(", "), INK.blue));
  down(142);
  const needs = who.subject.needs;
  card(174, 84 + needs.length * 38, `The subject compares that with what it waits for`);
  needs.forEach((need, i) => {
    const y = 254 + i * 38, got = who.found.includes(need);
    out.push(box(44, y - 17, 20, 20, 6, got ? INK.blue : INK.lift), text(80, y, need.kinds.map((k) => (k === "person" ? "a name" : `a ${k}`)).join(" or "), got ? INK.text : INK.body), text(W - 44, y, `worth ${need.worth}`, INK.body, `text-anchor="end"`));
  });
  let y = 174 + 84 + needs.length * 38 + 10; down(y); y += 32;
  const rows = [...state.readings].sort((a, b) => b.gap - a.gap);
  card(y, 74 + rows.length * 34, "Every subject has a gap, and the largest one is next");
  rows.forEach((r, i) => {
    const at = y + 82 + i * 34, next = state.next!.subject.id === r.subject.id;
    out.push(text(44, at, r.subject.line, next ? INK.text : INK.body, next ? bold : ""), box(270, at - 14, 440, 14, 7, INK.lift), box(270, at - 14, r.gap < 0.02 ? 0 : Math.max(14, 440 * r.gap), 14, 7, next ? INK.blue : "#6d727d"), text(W - 44, at, r.gap.toFixed(2), next ? INK.text : INK.body, `text-anchor="end"`));
  });
  y += 74 + rows.length * 34 + 10; down(y); y += 32;
  card(y, 112, "It asks"); out.push(text(44, y + 82, state.next!.text, INK.text, bold)); y += 112;
  await save("how.svg", page(W, y + 20, size, "How the next question is chosen", `The answer "${said}" is marked. The subject finds what it waits for. Every subject has a gap, and the largest, ${state.next!.subject.line}, leads to the question "${state.next!.text}"`, out));
}

{ // The terminal version, from a real run.
  const tmp = `${process.env.TMPDIR ?? "/tmp"}/clarity-bear-picture.md`;
  const run = Bun.spawnSync(["bun", new URL("../src/cli.ts", import.meta.url).pathname, "--sample", "cafe", "--out", tmp], { stdin: Buffer.from("Everyone who hates waste.\nDana Reyes, who closes the café on Pine Street.\n"), env: { ...process.env, FORCE_COLOR: "1" } });
  const all = run.stdout.toString().split("\n"), from = all.findLastIndex((l) => l.includes("Something to help")), to = all.findIndex((l) => l.includes("Your brief is in"));
  const lines = all.slice(from, to), TINT: Record<string, string> = { "38;5;245": "#9a9fa9", "38;5;240": "#5d626e", "38;5;217": INK.pink, "38;5;111": INK.blue };
  while (!lines.at(-1)!.trim()) lines.pop();
  const cw = 9.6, lh = 24, out: string[] = [], cols = Math.max(...lines.map((l) => l.replace(/\x1b\[[0-9;]*m/g, "").trimEnd().length));
  lines.forEach((l, i) => {
    let x = 0, style = "";
    for (const part of l.split(/(\x1b\[[0-9;]*m)/)) {
      const code = part.match(/^\x1b\[([0-9;]*)m$/);
      if (code) { style = code[1] === "0" ? "" : code[1]; continue; }
      const s = part.trimEnd(), lead = s.length - s.trimStart().length;
      if (s.trim()) out.push(text(12 + (x + lead) * cw, 44 + i * lh, s.trim(), TINT[style] ?? INK.text, `${style === "1" ? bold : ""} textLength="${n(s.trim().length * cw)}" lengthAdjust="spacingAndGlyphs"`));
      x += part.length;
    }
  });
  await save("terminal.svg", page(Math.ceil(cols * cw + 32), lines.length * lh + 44, 16, "Clarity Bear in a terminal", "The brief so far, with one clear line, one partly frosted and five covered, and the next question with two answers to choose from.", out));
}
