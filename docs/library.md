# Using it from code

```ts
import { idea, interviewer, prompt } from "clarity-bear";

const c = interviewer(idea);
```

To use the library in another project, type `bun link` in this folder and `bun link clarity-bear` in that one.

An interview is plain data. It holds the answers and your corrections, and it can be saved as JSON. Every function returns a new interview and leaves the old one as it was.

## Building an interview

| Call | Result |
| --- | --- |
| `c.start(text)` | A new interview with its opening statement |
| `c.answer(talk, id, text)` | Adds an answer to a subject |
| `c.change(talk, answerId, text)` | Replaces the words of an answer |
| `c.drop(talk, answerId)` | Keeps an answer on record and stops counting it |
| `c.takeBack(talk)` | Removes the last answer |
| `c.leaveBlank(talk, id)` | Stops asking about a subject |
| `c.settle(talk, key)` | Accepts that two answers fit together. The key comes from a conflict |

To correct the rules, add a word to `names` or `ignored`:

```ts
talk = { ...talk, names: [...talk.names, "dana"] };
```

## Reading it

`c.read(talk)` returns the whole state.

| Field | Meaning |
| --- | --- |
| `next` | The next question, with its subject and a reason. Absent when nothing larger is left to ask |
| `clear` | A whole number from 0 to 100 |
| `conflicts` | Pairs of answers that disagree |
| `readings` | One entry for each subject |

A reading has `clarity` from 0 to 1, the `gap`, the number of `asks`, the `sources` it was taken from, the `marks` in them, and the needs that are `found` and `missing`.

`c.read(talk, id)` asks about one subject next, whatever its gap.

A gap is `weight * (1 - clarity) / 2 ** asks`. Gaps of 0.2 or less are not asked about.

## Getting something out

| Call | Result |
| --- | --- |
| `c.markdown(talk)` | The brief as Markdown, with footnotes and blanks |
| `c.brief(talk)` | The same as data |
| `prompt(c)` | The interview as instructions for a model |
| `prompt(c, talk)` | The same, carrying on from an interview |
| `notice(text)` | The marks in any text |
