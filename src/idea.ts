/* The guide for a rough idea: seven subjects, the follow-ups for vague words,
   and the ways two answers can disagree. Copy it to write your own. */
import type { Check, Clash, Guide } from "./interview";
import { daysAway, type Mark } from "./notice";

const amount = (m: Mark) => m.kind === "number" || /\d|two|three|four|five|six|ten|half|an? (hour|day|week)/i.test(m.text);
const often = (m: Mark) => /every|each|daily|weekly|monthly|once|twice|times| a (day|week|month)/i.test(m.text);
const stem = (w: string) => w.toLowerCase().replace(/(?:es|s)$/, "");
const unit = (text: string, m: Mark) => text.slice(m.end).match(/^ ([a-zà-ÿ]{3,})/i)?.[1];

/** The first step comes after the whole thing is due. */
const late: Check = (said) => {
  const days = (id: string) => said.filter((s) => s.answer.subject === id).flatMap((s) => s.marks.flatMap((m) => { const d = m.kind === "time" ? daysAway(m.text) : undefined; return d == null ? [] : [{ a: s.answer, m, d }]; }));
  return days("step").flatMap((s) => days("when").filter((w) => s.d > w.d).map((w) => ({ a: s.a, b: w.a, first: s.m.text, second: w.m.text, say: "The first step comes after the date you need it." })));
};

/** Something is ruled out in one answer and used in another. */
const ruledOut: Check = (said) => said.flatMap((s) => s.marks.filter((m) => m.kind === "limit").flatMap((m) => {
  const noun = stem(m.text.split(" ").pop()!), out: Clash[] = [];
  for (const o of said) if (o !== s) for (const w of o.answer.text.matchAll(/[a-zà-ÿ]{3,}/gi)) {
    if (stem(w[0]) === noun && !o.marks.some((k) => k.kind === "limit" && w.index >= k.start && w.index < k.end)) out.push({ a: s.answer, b: o.answer, first: m.text, second: w[0], say: "One answer rules this out and the other uses it." });
  }
  return out;
}));

/** One named person in one answer and the whole world in another. */
const crowd: Check = (said) => said.filter((s) => s.answer.subject === "who").flatMap((s) => s.marks.filter((m) => m.kind === "person").flatMap((m) =>
  said.flatMap((o) => o.marks.filter((k) => /^(everyone|everybody|anyone|anybody)$/i.test(k.text)).map((k) => ({ a: s.answer, b: o.answer, first: m.text, second: k.text, say: "One answer is about one person and the other is about all of them." })))));

/** The same thing counted twice with different results. A target is supposed to
    differ from today, so proof is left alone. */
const counts: Check = (said) => {
  const counted = said.filter((s) => s.answer.subject !== "proof").flatMap((s) => s.marks.filter((m) => m.kind === "number").flatMap((m) => { const u = unit(s.answer.text, m); return u ? [{ a: s.answer, n: m.text, u }] : []; }));
  return counted.flatMap((x, i) => counted.slice(i + 1).filter((y) => stem(x.u) === stem(y.u) && x.n.toLowerCase() !== y.n.toLowerCase()).map((y) => ({ a: x.a, b: y.a, first: `${x.n} ${x.u}`, second: `${y.n} ${y.u}`, say: "The same thing has two different counts." })));
};

export const idea: Guide = {
  name: "A rough idea",
  opening: "Write your idea in one sentence.",
  subjects: [
    { id: "who", line: "It is for", weight: 1, missing: "Nobody has said who it is for.", blind: "whether they want it",
      ask: "Who is it for? Start with one person.",
      needs: [
        { worth: 5, kinds: ["person"], half: ["role"], ask: "Can you name one of them? Somebody you could call." },
        { worth: 2, kinds: ["place"], ask: "Where would you find this person on an ordinary day?" }],
      starters: ["The first person is ", "They work at "],
      overhear: { pattern: /\bfor ((?:my|our|a|an|the)? ?[^,.;]+?)(?= (?:where|who|that|so|to|by|before)\b|[,.;]|$)/i, kinds: ["person", "role", "vague"] } },
    { id: "trouble", line: "What goes wrong", weight: 0.95, missing: "Nobody has described a time it went wrong.", blind: "whether it matters enough to fix",
      ask: "What goes wrong today? Describe the last time it happened.",
      needs: [
        { worth: 7, kinds: ["event"], ask: "When did that last happen, and to whom?" },
        { worth: 4, kinds: ["number", "time"], test: amount, ask: "How much was lost that time? Hours, money, a count of anything." },
        { worth: 3, kinds: ["time"], ask: "Which day was that?" }],
      starters: ["Last week, ", "It cost "],
      overhear: { pattern: /[^,.;]*\b(?:forgets?|loses?|lost|wastes|threw|throw|misses|missed|can['’]t|breaks?|too (?:long|slow|late))\b[^,.;]*/i } },
    { id: "today", line: "What they do now", weight: 0.75, missing: "Nobody has said what happens in the meantime.", blind: "whether the old way is already good enough",
      ask: "What do they do about it now?",
      needs: [
        { worth: 4, kinds: ["number", "time"], test: amount, ask: "What does that cost them each time, in minutes or money?" },
        { worth: 3, kinds: ["time"], test: often, ask: "How often do they do that?" }],
      starters: ["At the moment they ", "Every week they "] },
    { id: "proof", line: "It worked if", weight: 0.9, missing: "Nobody has said how you would know it worked.", blind: "whether this is the right thing to count",
      ask: "How will you know it worked?",
      needs: [
        { worth: 5, kinds: ["number", "time"], test: amount, ask: "What would you count? Give the number now and the number you want." },
        { worth: 2, kinds: ["time"], ask: "When will you look at that number?" }],
      starters: ["It goes from ", "I will check on "] },
    { id: "when", line: "It is needed", weight: 0.6, missing: "Nobody has given a date.", blind: "whether you can make that date",
      ask: "When does it have to exist?",
      needs: [{ worth: 1, kinds: ["time"], ask: "Can you put a day or a month on that?" }],
      starters: ["By ", "In "],
      overhear: { pattern: /\b(?:by|before|until) (?:next |the end of )?(?:[A-Z]\w+|tomorrow|week|month|summer|spring|winter)(?: \d+)?/, kinds: ["time"] } },
    { id: "limits", line: "It leaves out", weight: 0.55, missing: "Nobody has said what it leaves out.", blind: "whether you will keep to it",
      ask: "What will it leave out, at least at first?",
      needs: [
        { worth: 5, kinds: ["limit"], ask: "Name one thing it will not do." },
        { worth: 2, kinds: ["number"], ask: "What is the most you would spend on it, or the most people it serves?" }],
      starters: ["It has no ", "The most I will spend is "],
      overhear: { pattern: /\b(?:without|won['’]t|no) [^,.;]+/i, kinds: ["limit"] } },
    { id: "step", line: "First", weight: 0.7, missing: "Nobody has said what happens first.", blind: "whether it is the smallest step",
      ask: "What is the smallest step that would teach you something?",
      needs: [
        { worth: 4, kinds: ["time"], ask: "When will that first step happen?" },
        { worth: 3, kinds: ["person", "role"], words: /\b(?:I|we)\b/, ask: "Who does that first step?" }],
      starters: ["Tomorrow I ", "I ask "] },
  ],
  probes: [
    [/^(would|will|might|could) /i, (w) => `“${w}” is a prediction. Has anyone already done something about it?`],
    [/^(everyone|everybody|anyone|anybody|people|users|nobody)$/i, (w) => `“${w}” is hard to visit. Who is the first one?`],
    [/^(soon|later|eventually|sometime|whenever|asap)$/i, (w) => `“${w}” is not on a calendar. Which month?`],
    [/^(better|easier|faster|smarter|simpler|nicer?|improve|improved|efficient|efficiently)$/i, (w) => `“${w}” compared with what? Give me something you could count.`],
    [/^(some|many|several|various|a lot|lots)$/i, (w) => `How many is “${w}”?`],
    [/^(something|somehow|stuff|things?|solution|platform|impact|engagement)$/i, (w) => `What would I see if I were standing next to the “${w}”?`],
  ],
  checks: [late, ruledOut, crowd, counts],
};
