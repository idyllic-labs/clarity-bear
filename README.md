# Clarity Bear

Clarity Bear interviews you about a rough idea and leaves you with a one-page brief that shows what is still undecided.

![A bear walks beside a page covered by strips of frosted glass and asks a question at each one. Each answer clears a strip.](assets/hero.gif)

```sh
git clone https://github.com/idyllic-labs/clarity-bear.git
cd clarity-bear
bun install
bun run play
```

You need [Bun](https://bun.sh) 1.3 or later. `play` starts an interview in your terminal. You can also [try it in the browser](https://idylliclabs.com/projects/clarity-bear), or watch one play itself with `bun run demo`.

It asks one question at a time. The answers lie under frosted glass, drawn as shaded blocks in the terminal, and a line clears as its answer becomes specific. It works from written rules, so it calls no model and nothing you type leaves your computer.

## One brief at three moments

<picture>
  <source media="(max-width: 600px)" srcset="assets/brief-narrow.svg">
  <img src="assets/brief.svg" alt="The same brief three times. After two vague answers every line is frosted and it is 9% clear. Three answers later, who it is for and what goes wrong can be read, at 40%. In the finished brief six lines are readable, and what it leaves out is an empty line, at 90%.">
</picture>

Blue marks a word that counts, such as a name, a day or an amount. Pink marks one that could mean anything, such as “everyone”. The last brief is finished with one subject left blank, because nobody has decided it.

## In a terminal

`bun run play --sample cafe` starts from the idea in the picture and offers answers to choose from.

![A terminal. The line "It is for" can be read and the other six are covered. Clarity Bear says it sees a name and a place, says it cannot tell whether they want it, and asks "How will you know it worked?"](assets/terminal.svg)

Type an answer or press a number. `/blank` leaves a subject open, `/back` takes an answer back, and `/done` stops at any point. Once you have answered something, stopping writes two files:

- `brief.md` has your sentences, a note of the question each one answered, and a blank line for every open subject.
- `brief.json` is the interview. Carry on with `bun run play brief.json`.

If two answers disagree, it shows both and asks which one stays. An example is a first step planned for after the deadline.

## In the browser

The [playground](https://idylliclabs.com/projects/clarity-bear) runs the same rules. The glass moves while you type, and the pointer wipes it to show what is underneath.

![The playground. Two lines of the brief are clear. "They sort of deal with it" is still frosted, and the bear asks what that costs each time, in minutes or money.](assets/playground.png)

## As a prompt

```sh
bun run play --prompt
```

This prints the interview as instructions for a language model. The model is told to ask one question in each reply, to show you a table of what is clear, partial and missing, and to leave undecided subjects blank. `bun run play brief.json --prompt` includes the answers you have already given. How closely models follow it has not been measured.

## From code

```ts
import { idea, interviewer } from "clarity-bear";

const c = interviewer(idea);

let talk = c.start("Something to help with the food we throw away at the café.");
console.log(c.read(talk).next?.text);

talk = c.answer(talk, "who", "Everyone who hates waste.");
console.log(c.read(talk).next?.text);

talk = c.answer(talk, "who", "Dana Reyes, who closes the café on Pine Street.");
for (const r of c.read(talk).readings) console.log(r.subject.line, r.clarity.toFixed(2));
```

```text
Who is it for? Start with one person.
“Everyone” is hard to visit. Who is the first one?
It is for 1.00
What goes wrong 0.20
What they do now 0.00
It worked if 0.00
It is needed 0.00
It leaves out 0.00
First 0.00
```

What goes wrong is already at 0.20 because the opening sentence mentioned it. The program is [`examples/quickstart.ts`](examples/quickstart.ts), and [Using it from code](docs/library.md) lists every function.

## What is inside

| Part | Where |
| --- | --- |
| The rules that find names, numbers, days, places and vague words | [`src/notice.ts`](src/notice.ts) |
| Gaps, questions, contradictions and the brief | [`src/interview.ts`](src/interview.ts) |
| The seven subjects for a rough idea | [`src/idea.ts`](src/idea.ts) |
| The interview as instructions for a model | [`src/prompt.ts`](src/prompt.ts) |
| The terminal version | [`src/cli.ts`](src/cli.ts) |
| A bug-report interview, a short program and a test of the score | [`examples/`](examples) |

There are no dependencies when it runs.

## How it works

Each subject lists the kinds of word it is waiting for, and each item on the list has a question that would get it. A subject’s gap is its weight, multiplied by how unclear it is, and halved every time it has been asked about. The halving stops the interview from returning to the same subject for ever.

![Four steps. "Dana Reyes closes the café" is found to hold a name and a place. The subject was waiting for both. Seven gaps are compared, and the largest is "What goes wrong" at 0.76. The next question is "What goes wrong today? Describe the last time it happened."](assets/how.svg)

If your first answer about a subject settles little, the next question is a follow-up. Otherwise the largest gap decides. The interview keeps only what you said. Clarity, gaps and the brief are worked out from that each time, so changing an old answer changes everything that depended on it.

## Subjects of your own

A list of subjects is called a guide. This part of [`examples/bug-report.ts`](examples/bug-report.ts) adds a rule that finds version numbers, and a subject that waits for one.

```ts
rules: [
  { kind: "version", pattern: /\bv?\d+\.\d+(?:\.\d+)?\b/ },
],
subjects: [
  { id: "where", line: "Where", weight: 0.8, missing: "Nobody has given a version.", blind: "whether other versions do it too",
    ask: "Which version are you on?",
    needs: [{ worth: 1, kinds: ["version"], ask: "What is the version number?" }] },
],
```

Report a bug of your own, or feed it the answers in the repository:

```sh
bun run play --guide examples/bug-report.ts
bun run play --guide examples/bug-report.ts --out bug.md < examples/bug-report.txt
```

One of those answers is “It was sort of stuck.” It holds no message, so the interview asks “What did the message say, word for word, in quotes?” The vague answer does not reach `bug.md`:

```markdown
# The export is broken.

**To see it**

I clicked the export button and nothing downloaded.[^1]

**What happened**

“Could not write file” appeared under the button.[^3]

**Where**

Version 2.4.1.[^4]

[^1]: Answer to: What did you do just before it broke?
[^3]: Answer to: What did the message say, word for word, in quotes?
[^4]: Answer to: Which version are you on?
```

[Writing a guide](docs/guides.md) covers every field, and how to compare answers with each other.

## What it does not do

- **It does not judge the idea.** 100% means that every answer has the right kinds of word in it. `bun run demo` reaches 100% with a raincoat for a goldfish.
- **It cannot tell whether an answer is true.** After each answer it names one thing it cannot know.
- **It reads English only**, and finds names mostly by their capital letters. The playground lets you correct a word. From code, use `names` and `ignored`.
- **Its weights are a judgment about small projects.** They have not been tested against how projects turn out.

## What we learned

The prototype had a language model score ten subjects after every answer. For four of the ten, the model had been given a name and no description of what to look for. Nothing on the screen showed it. A subject here cannot be loaded without a list of what it is waiting for.

A score like this can also be satisfied by words that mean nothing. `bun examples/shuffle.ts` takes a brief that scores 100%, shuffles the words inside each answer and scores it again. Over 1,000 shuffles the median is 83%, while vague answers in good English score 12%. The [write-up](https://idylliclabs.com/projects/clarity-bear#write-up) explains both results.

## Related work

- [The Mom Test](https://www.momtestbook.com/), by Rob Fitzpatrick, is the source of asking about the last time something happened.
- The clarify step in [Spec Kit](https://github.com/github/spec-kit) asks one question at a time about gaps in a software specification.
- Slot filling, in dialogue systems, continues a conversation until a list of facts is complete.

## Development

```sh
bun test
bun run check
bun assets/draw.ts
```

The last command draws the diagrams and the terminal picture again from the library.

## License

[MIT](LICENSE). Made by William Chen at [Idyllic Labs](https://idylliclabs.com). The first version was designed with Julius Lattke, around his instruction to an AI to ask one question at a time. The café, the goldfish and the bug are invented.
