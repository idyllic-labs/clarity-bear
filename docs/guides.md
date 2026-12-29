# Writing a guide

A guide says what an interview is about. It is a plain object, and a file that exports one as its default can be run with `--guide`:

```sh
bun run play --guide examples/bug-report.ts
```

The smallest useful one has a single subject. Save this as `dinner.ts` in this folder:

```ts
import type { Guide } from "clarity-bear";

const dinner: Guide = {
  name: "A dinner",
  opening: "Say what the dinner is for.",
  subjects: [
    { id: "when", line: "It is on", weight: 1, missing: "Nobody has chosen a day.", blind: "whether everybody is free",
      ask: "When is it?",
      needs: [
        { worth: 1, kinds: ["time"], ask: "Which day?" },
        { worth: 2, kinds: ["number"], ask: "How many people are coming?" },
      ] },
  ],
};
export default dinner;
```

```sh
bun run play --guide dinner.ts
```

[`examples/bug-report.ts`](../examples/bug-report.ts) adds rules and a check. [`src/idea.ts`](../src/idea.ts) is the full guide for a rough idea.

## The guide

| Field | Meaning |
| --- | --- |
| `name` | What the interview is about. It appears in the prompt and in error messages |
| `opening` | The request that starts the interview |
| `subjects` | The lines of the brief, in the order they are printed |
| `rules` | Optional. Your own kinds of word |
| `probes` | Optional. Follow-up questions for vague words |
| `checks` | Optional. Functions that compare answers with each other |

## A subject

| Field | Meaning |
| --- | --- |
| `id` | A short name, used by `/ask` and in code |
| `line` | The start of its line in the brief, such as “It worked if” |
| `ask` | The first question about it |
| `needs` | What it is waiting for. At least one is required |
| `weight` | How much it matters next to the others, from 0 to 1. A higher weight is asked about sooner |
| `missing` | The sentence printed under the blank while there is no answer |
| `blind` | What no rule can tell about an answer. It is shown after every answer, following “I cannot tell” |
| `starters` | Optional. Beginnings to offer when there are no ready answers |
| `overhear` | Optional. A pattern that finds the subject inside an answer to something else |

A subject mentioned only in passing is never more than half clear.

## A need

| Field | Meaning |
| --- | --- |
| `kinds` | The kinds of word that satisfy it. Any one is enough |
| `ask` | The question that would get it |
| `worth` | Its share of the subject, compared with the other needs |
| `half` | Optional. Kinds that count for half, as “a baker” is half of a name |
| `test` | Optional. A further condition on the word that was found |
| `words` | Optional. A pattern of plain words that also count |

An answer of two words or more starts at 0.3. The needs share the other 0.7 by worth. Each vague word or prediction in the latest answer takes away 0.1, up to 0.3.

A gap of 0.2 or less is not asked about. A need with little worth may therefore never get its own question, though it still counts when an answer happens to satisfy it.

## Kinds of word

The built-in kinds are `person`, `role`, `number`, `time`, `place`, `event`, `limit`, `vague` and `guess`. A `limit` is something ruled out, such as “no app”. An `event` is a past action in a sentence that also has a name or a time. A `guess` is a prediction, such as “would love”.

Your own rules run first, so their words are not read as anything else:

```ts
rules: [{ kind: "version", pattern: /\bv?\d+\.\d+(?:\.\d+)?\b/ }]
```

## Checks

A check receives every answer that still counts, with its marks, and returns the pairs that disagree. The interview pauses on the first one until it is settled. Answers to the same question are never treated as a disagreement, because the second one refines the first.

This one reports two different version numbers:

```ts
import type { Check } from "clarity-bear";

const versions: Check = (said) => {
  const all = said.flatMap((s) => s.marks.filter((m) => m.kind === "version").map((m) => ({ answer: s.answer, text: m.text })));
  return all.flatMap((x, i) => all.slice(i + 1).filter((y) => y.text !== x.text)
    .map((y) => ({ a: x.answer, b: y.answer, first: x.text, second: y.text, say: "Two different versions are named." })));
};
```

## Mistakes in a guide

`interviewer(guide)` throws when a guide has no subjects, uses an id twice, or has a subject with no needs, a weight of 0 or a need worth 0. The message names the subject.

A guide is a program. Running one runs its code with your permissions, so read a stranger’s guide first.
