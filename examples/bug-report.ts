/* Subjects of your own: an interview that gets a usable bug report.
   Run it with: bun run play --guide examples/bug-report.ts */
import type { Check, Guide } from "clarity-bear";

/** Two answers that name different versions of the same thing. */
const versions: Check = (said) => {
  const all = said.flatMap((s) => s.marks.filter((m) => m.kind === "version").map((m) => ({ answer: s.answer, text: m.text })));
  return all.flatMap((x, i) => all.slice(i + 1).filter((y) => y.text !== x.text).map((y) => ({ a: x.answer, b: y.answer, first: x.text, second: y.text, say: "Two different versions are named." })));
};

const bugReport: Guide = {
  name: "A bug report",
  opening: "Say what is broken in one sentence.",
  // Kinds of word that only matter here. They run before the built-in rules.
  rules: [
    { kind: "version", pattern: /\bv?\d+\.\d+(?:\.\d+)?\b/ },
    { kind: "message", pattern: /["“`][^"”`]{4,}["”`]/ },
    { kind: "action", pattern: /\b(?:click|press|open|run|type|drag|paste|save|upload|reload)(?:ed|s)?\b/i },
  ],
  subjects: [
    { id: "steps", line: "To see it", weight: 1, missing: "Nobody has said how to make it happen.", blind: "whether these steps are enough on another machine",
      ask: "What did you do just before it broke?",
      needs: [{ worth: 3, kinds: ["action"], ask: "Which button or command was it?" }, { worth: 1, kinds: ["number"], ask: "How many times out of ten does it happen?" }] },
    { id: "saw", line: "What happened", weight: 0.9, missing: "Nobody has said what appeared.", blind: "whether this is the cause or a symptom",
      ask: "What did you see? Paste the message if there was one.",
      needs: [{ worth: 1, kinds: ["message"], ask: "What did the message say, word for word, in quotes?" }] },
    { id: "where", line: "Where", weight: 0.8, missing: "Nobody has given a version.", blind: "whether other versions do it too",
      ask: "Which version are you on?",
      needs: [{ worth: 1, kinds: ["version"], ask: "What is the version number?" }] },
  ],
  probes: [[/^(sometimes|often|something|stuff|things?)$/i, (w) => `What exactly was the “${w}”?`]],
  checks: [versions],
};
export default bugReport;
