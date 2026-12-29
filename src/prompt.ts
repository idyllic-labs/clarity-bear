/* The same interview, written out as instructions for a language model. The
   model understands far more than the rules do. What it gets from here is the
   map: the list of gaps, what would fill each one, and the duty to show it. */
import { OPENING, type Interview, type Interviewer } from "./interview";

const status = (clarity: number, empty: boolean) => (empty ? "missing" : clarity >= 0.85 ? "clear" : "partial");

/** Instructions to paste into any assistant. With an interview, it carries on
    from the answers already given. */
export function prompt(c: Interviewer, iv?: Interview): string {
  const { guide } = c, state = iv && c.read(iv);
  const out = [
    `You are interviewing me. Subject: ${guide.name.toLowerCase()}. Work out what I mean and leave me with a short brief in my own words.`,
    "",
    "## The map",
    "",
    "Keep this map and show it to me at the top of every reply, as a table with four columns: subject, status, my words, still needed. Status is clear, partial or missing. Do not give a score. Quote me in the third column and do not improve my wording.",
    "",
    ...guide.subjects.map((s, i) => [`${i + 1}. ${s.line}. ${s.ask}`, ...s.needs.map((n) => `   - Still needed until I say it: ${n.ask}`), `   - When I answer, remind me: “I cannot tell ${s.blind}.”`].join("\n")),
    "",
    "## How to ask",
    "",
    "- Ask one question in each reply. Offer two or three short answers to choose from, and let me write my own.",
    "- Ask about the subject where a specific answer would change the most. Tell me in a few words why you chose it.",
    "- If my answer is vague, name the vague word and follow up once. Then move to another subject.",
    "- Prefer the last time something happened to what I say would happen.",
    "- If two of my answers disagree, quote both and ask which one stays before you go on.",
    "- If I say I do not know, or ask to leave a subject blank, mark it blank and stop asking.",
    "- I can stop at any time. Do not talk me into finishing.",
    "",
    "## The brief",
    "",
    "When I stop, or when you have nothing important left to ask, write the brief. Give each subject one line made from my own sentences. Leave a visible blank for anything that is missing. Never fill a blank with a guess. Finish with what you could not judge, including whether the idea is any good: specific answers can still be wrong.",
  ];
  if (iv && state) {
    out.push("", "## Where we are", "", `I started with: “${iv.answers[0].text.trim()}”`, "");
    for (const r of state.readings) {
      const empty = !r.sources.length, said = r.sources.map((x) => `“${x.quote}”`).join(" ");
      out.push(`- ${r.subject.line}: ${iv.blank.includes(r.subject.id) && empty ? "I left this blank" : status(r.clarity, empty)}.${said ? ` ${said}` : ""}${r.missing.length && !empty ? ` Still needed: ${r.missing.map((n) => n.ask).join(" ")}` : ""}`);
    }
    for (const x of state.conflicts) out.push(`- These disagree: “${x.first}” and “${x.second}”. ${x.say}`);
    const last = iv.answers.at(-1)!;
    out.push("", last.subject === OPENING ? "Start with your first question." : "Carry on from here.");
  } else out.push("", `Start by asking me this: ${guide.opening}`);
  return `${out.join("\n")}\n`;
}
