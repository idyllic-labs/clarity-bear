/* How much does the score know about meaning? Take a finished brief, shuffle
   the words inside every answer, and score it again. */
import { idea, interviewer, SAMPLES, type Interview } from "clarity-bear";

const c = interviewer(idea);
/** A small fixed sequence, so that everybody gets the same result. */
let seed = 1;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
function shuffled(text: string): string {
  const words = text.split(" ");
  for (let i = words.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [words[i], words[j]] = [words[j], words[i]]; }
  return words.join(" ");
}

for (const s of SAMPLES) {
  const fill = (id: string, i: number) => s.replies[id].at(i)!;
  const build = (change: (t: string) => string, i: number): Interview => idea.subjects.reduce((iv, x) => c.answer(iv, x.id, change(fill(x.id, i))), c.start(s.text));
  const plain = c.read(build((t) => t, -1)).clear, vague = c.read(build((t) => t, 0)).clear;
  const runs = Array.from({ length: 1000 }, () => c.read(build(shuffled, -1)).clear).sort((a, b) => a - b);
  console.log(`${s.name}: ${plain}% as written, ${runs[500]}% in the middle of 1,000 shuffles (${runs[0]}% to ${runs[999]}%), ${vague}% with the first answers offered`);
}
