import { idea, interviewer } from "clarity-bear";

const c = interviewer(idea);

let talk = c.start("Something to help with the food we throw away at the café.");
console.log(c.read(talk).next?.text);

talk = c.answer(talk, "who", "Everyone who hates waste.");
console.log(c.read(talk).next?.text);

talk = c.answer(talk, "who", "Dana Reyes, who closes the café on Pine Street.");
for (const r of c.read(talk).readings) console.log(r.subject.line, r.clarity.toFixed(2));
