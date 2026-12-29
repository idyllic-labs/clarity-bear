/* The interview. The only state is what the person said. The gaps, the next
   question, the contradictions and the brief are worked out from it each time,
   so changing an answer changes everything that depended on it. */
import { notice, type Kind, type Mark, type Rule } from "./notice";

/** One thing a subject is waiting for, and the question that would get it. */
export type Need = {
  /** How much of the subject this settles, next to its other needs. */
  worth: number;
  /** Kinds of word that count. Any one of them will do. */
  kinds: Kind[];
  /** Kinds that get halfway there. "A baker" is half of a name. */
  half?: Kind[];
  /** Plain words that also count, such as "I" for who does something. */
  words?: RegExp;
  /** A further condition on the word that was found. */
  test?: (mark: Mark) => boolean;
  ask: string;
};

export type Subject = {
  id: string;
  /** The start of its line in the brief, such as "It worked if". */
  line: string;
  /** What to say while there is nothing here. */
  missing: string;
  /** What no rule can tell you about an answer. Shown after every answer. */
  blind: string;
  /** How much it matters next to the others, from 0 to 1. */
  weight: number;
  ask: string;
  needs: Need[];
  /** Beginnings to offer when somebody is stuck. */
  starters?: string[];
  /** Finds the subject inside an answer to something else. */
  overhear?: { pattern: RegExp; kinds?: Kind[] };
};

/** What an interview is about. Subjects are listed in the order of the brief. */
export type Guide = {
  name: string;
  /** The request that starts the interview. */
  opening: string;
  subjects: Subject[];
  /** Follow-up questions for words that could mean anything. */
  probes?: [RegExp, (word: string) => string][];
  rules?: Rule[];
  checks?: Check[];
};

export type Answer = { id: number; subject: string; text: string; /** The question it answered. */ asked?: string; dropped?: boolean };

/** Plain data. Save it as JSON and carry on later. */
export type Interview = {
  /** The first answer is the opening statement. Its subject is "opening". */
  answers: Answer[];
  /** Subjects the person chose to leave blank. */
  blank: string[];
  /** Contradictions the person says are not contradictions. */
  settled: string[];
  /** Words the rules misread. */
  ignored: string[];
  /** Names the rules missed. */
  names: string[];
};

/** An answer that still counts, with the marks in it. */
export type Said = { answer: Answer; marks: Mark[] };
export type Clash = { a: Answer; b: Answer; first: string; second: string; say: string };
export type Conflict = Clash & { key: string };
/** Compares answers with each other. */
export type Check = (said: Said[]) => Clash[];

export type Source = { answer: Answer; quote: string; /** Said while answering something else. */ passing: boolean };
export type Reading = {
  subject: Subject; sources: Source[]; marks: Mark[]; found: Need[]; missing: Need[];
  /** From 0 to 1. It measures the words and not the idea. */
  clarity: number;
  /** How many times it has been asked about. */
  asks: number;
  /** How badly the interview wants it. The largest one is asked next. */
  gap: number;
};
export type Question = { subject: Subject; text: string; why: string };
export type State = { readings: Reading[]; conflicts: Conflict[]; next?: Question; /** From 0 to 100. */ clear: number };
export type Line = { subject: Subject; quotes: { answer: number; text: string }[] };

export const OPENING = "opening";
const ENOUGH = 0.2, ANSWERED = 0.3;
const UNKNOWN = /^\W*(?:i )?(?:do(?:n['’]t| not) know|idk|dunno|no idea|not sure|unsure|no clue)\b/i;
const count = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const loose = (m: Mark) => m.kind === "vague" || m.kind === "guess";

/** Throws when a guide could not work, and says which part is wrong. */
function inspect(guide: Guide) {
  const seen = new Set<string>([OPENING]);
  if (!guide.subjects.length) throw new Error(`The guide "${guide.name}" has no subjects.`);
  for (const s of guide.subjects) {
    if (seen.has(s.id)) throw new Error(`The guide "${guide.name}" uses the id "${s.id}" twice, or for something reserved.`);
    seen.add(s.id);
    if (!(s.weight > 0)) throw new Error(`"${s.id}" needs a weight above 0, or it will never be asked about.`);
    if (!s.needs.length) throw new Error(`"${s.id}" has no needs. Without one, a score would mean nothing.`);
    if (s.needs.some((n) => !(n.worth > 0))) throw new Error(`Every need of "${s.id}" must be worth more than 0.`);
  }
}

/** Binds a guide to the functions that run it. All of them are pure. */
export function interviewer(guide: Guide) {
  inspect(guide);
  const subject = (id: string): Subject => {
    const s = guide.subjects.find((x) => x.id === id);
    if (!s) throw new Error(`"${id}" is not a subject of "${guide.name}". It has ${guide.subjects.map((x) => x.id).join(", ")}.`);
    return s;
  };

  const start = (text: string): Interview => ({ answers: [{ id: 0, subject: OPENING, text }], blank: [], settled: [], ignored: [], names: [] });
  function answer(iv: Interview, id: string, text: string): Interview {
    subject(id);
    return { ...iv, blank: iv.blank.filter((b) => b !== id), answers: [...iv.answers, { id: Math.max(...iv.answers.map((a) => a.id)) + 1, subject: id, text, asked: read(iv, id).next!.text }] };
  }
  /** Withdraw an answer. It stays on record and no longer counts. */
  const drop = (iv: Interview, id: number): Interview => ({ ...iv, answers: iv.answers.map((a) => (a.id === id ? { ...a, dropped: true } : a)) });
  const change = (iv: Interview, id: number, text: string): Interview => ({ ...iv, answers: iv.answers.map((a) => (a.id === id ? { ...a, text, dropped: false } : a)) });
  const takeBack = (iv: Interview): Interview => (iv.answers.length > 1 ? { ...iv, answers: iv.answers.slice(0, -1) } : iv);
  const leaveBlank = (iv: Interview, id: string): Interview => ({ ...iv, blank: [...iv.blank, subject(id).id] });
  const settle = (iv: Interview, key: string): Interview => ({ ...iv, settled: [...iv.settled, key] });

  /** The marks in a text, after the person's corrections. */
  function marks(iv: Interview, text: string): Mark[] {
    const names = iv.names.map((n) => ({ kind: "person", pattern: new RegExp(`(?<![\\p{L}\\d])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "gu") }));
    return notice(text, [...names, ...(guide.rules ?? [])]).filter((m) => !iv.ignored.includes(m.text));
  }

  function readSubject(iv: Interview, s: Subject): Omit<Reading, "gap"> {
    const said = iv.answers.filter((a) => a.subject === s.id);
    const kept = said.filter((a) => !a.dropped && !UNKNOWN.test(a.text) && a.text.trim());
    // A later answer replaces an earlier one that had nothing definite in it.
    const direct = kept.filter((a, i) => i === kept.length - 1 || marks(iv, a.text).some((m) => !loose(m)));
    const sources: Source[] = direct.map((a) => ({ answer: a, quote: a.text.trim(), passing: false }));
    if (!direct.length && s.overhear) for (const a of iv.answers) {
      if (a.dropped || a.subject === s.id) continue;
      const m = a.text.match(s.overhear.pattern), quote = m && (m[1] ?? m[0]).trim(), kinds = s.overhear.kinds;
      if (quote && (!kinds || marks(iv, quote).some((k) => kinds.includes(k.kind)))) sources.push({ answer: a, quote, passing: true });
    }
    const all = sources.flatMap((x) => marks(iv, x.quote));
    const has = (n: Need) => all.some((m) => n.kinds.includes(m.kind) && (!n.test || n.test(m))) || (!!n.words && sources.some((x) => n.words!.test(x.quote)));
    const found = s.needs.filter(has), missing = s.needs.filter((n) => !has(n));

    let clarity = 0;
    if (sources.some((x) => count(x.quote) >= 2)) {
      const total = s.needs.reduce((sum, n) => sum + n.worth, 0);
      const got = found.reduce((sum, n) => sum + n.worth, 0) + missing.reduce((sum, n) => sum + (all.some((m) => n.half?.includes(m.kind)) ? n.worth / 2 : 0), 0);
      clarity = ANSWERED + (1 - ANSWERED) * (got / total);
      const last = sources[sources.length - 1];
      clarity -= Math.min(0.3, 0.1 * marks(iv, last.quote).filter(loose).length);
      // Something mentioned in passing was never the answer to a question.
      if (last.passing) clarity = Math.min(clarity, 0.5);
    }
    return { subject: s, sources, marks: all, found, missing, clarity: Math.max(0, Math.min(1, clarity)), asks: said.length };
  }

  function conflicts(iv: Interview): Conflict[] {
    const said = iv.answers.filter((a) => !a.dropped).map((a) => ({ answer: a, marks: marks(iv, a.text) })), out: Conflict[] = [];
    for (const check of guide.checks ?? []) for (const c of check(said)) {
      // A second answer to the same question refines the first.
      if (c.a.subject === c.b.subject) continue;
      const o = c.a.id < c.b.id ? c : { ...c, a: c.b, b: c.a, first: c.second, second: c.first };
      const key = `${o.a.id}:${o.b.id}:${o.first}:${o.second}`.toLowerCase();
      if (!iv.settled.includes(key) && !out.some((x) => x.a.id === o.a.id && x.b.id === o.b.id)) out.push({ ...o, key });
    }
    return out;
  }

  function question(iv: Interview, r: Reading): Question {
    const last = r.sources.at(-1), probes = guide.probes ?? [];
    let text = r.subject.ask;
    if (last && !last.passing && r.missing.length) {
      text = r.missing[0].ask;
      // “People would love it” is a prediction first, and vague second.
      for (const m of marks(iv, last.quote).filter(loose).sort((a, b) => Number(b.kind === "guess") - Number(a.kind === "guess"))) {
        const probe = probes.find(([p]) => p.test(m.text));
        if (probe) { text = probe[1](m.text); break; }
      }
    }
    const why = !last ? r.subject.missing : last.passing ? `You mentioned “${last.quote}” in passing.` : r.missing.length ? "Your answer still has a piece missing." : "This part is clear. You can still add to it.";
    return { subject: r.subject, text, why };
  }

  /** Everything there is to show, worked out from what was said. Pass a subject
      to ask about that one next. */
  function read(iv: Interview, asked?: string): State {
    if (asked) subject(asked);
    const clash = conflicts(iv);
    const readings = guide.subjects.map((s): Reading => {
      const r = readSubject(iv, s);
      // Two answers that disagree are not a clear answer to either question.
      if (clash.some((c) => c.a.subject === s.id || c.b.subject === s.id)) r.clarity = Math.min(r.clarity, 0.35);
      // A gap shrinks by half each time it is asked about, so it cannot nag.
      return { ...r, gap: iv.blank.includes(s.id) ? 0 : (s.weight * (1 - r.clarity)) / 2 ** r.asks };
    });
    const waiting = readings.filter((r) => r.gap > ENOUGH).sort((a, b) => b.gap - a.gap);
    // A first answer that settles little gets one follow-up before moving on.
    const last = waiting.find((r) => r.subject.id === iv.answers.at(-1)?.subject);
    const stay = last && last.asks === 1 && last.clarity < 0.6 && last.sources.some((x) => !x.passing) ? last : undefined;
    const chosen = asked ? readings.find((r) => r.subject.id === asked) : stay ?? waiting[0];
    const total = guide.subjects.reduce((sum, s) => sum + s.weight, 0);
    return { readings, conflicts: clash, next: chosen && question(iv, chosen), clear: Math.round((100 * readings.reduce((sum, r) => sum + r.clarity * r.subject.weight, 0)) / total) };
  }

  /** The brief uses the person's own words. A gap has no quotes. */
  const brief = (iv: Interview): Line[] => guide.subjects.map((s) => ({ subject: s, quotes: readSubject(iv, s).sources.map((x) => ({ answer: x.answer.id, text: x.quote })) }));

  /** The brief as Markdown. Every line has a note saying which question it
      answered, and a gap is left as a blank to fill in. */
  function markdown(iv: Interview): string {
    const lines = brief(iv), used = new Set(lines.flatMap((l) => l.quotes.map((q) => q.answer)));
    const clash = conflicts(iv);
    for (const c of clash) { used.add(c.a.id); used.add(c.b.id); }
    const out = [`# ${iv.answers[0].text.trim()}`, ""];
    for (const l of lines) {
      out.push(`**${l.subject.line}**`, "");
      if (l.quotes.length) out.push(l.quotes.map((q) => `${q.text}[^${q.answer}]`).join("\n\n"), "");
      else out.push("\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_", "", `*${l.subject.missing}*`, "");
    }
    if (clash.length) out.push("## Unsettled", "", ...clash.map((c) => `- “${c.first}”[^${c.a.id}] and “${c.second}”[^${c.b.id}]. ${c.say}`), "");
    out.push(...iv.answers.filter((a) => used.has(a.id)).map((a) => `[^${a.id}]: ${a.subject === OPENING ? "From the opening statement." : `Answer to: ${a.asked ?? subject(a.subject).ask}`}`));
    return `${out.join("\n").trimEnd()}\n`;
  }

  return { guide, subject, start, answer, drop, change, takeBack, leaveBlank, settle, marks, conflicts, read, brief, markdown };
}
export type Interviewer = ReturnType<typeof interviewer>;
