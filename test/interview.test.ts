import { describe, expect, test } from "bun:test";
import { idea, interviewer, SAMPLES, type Guide, type Interview } from "../src";
import bugReport from "../examples/bug-report";

const c = interviewer(idea);
const say = (text: string, ...said: [string, string][]) => said.reduce<Interview>((iv, [id, t]) => c.answer(iv, id, t), c.start(text));
const clarity = (iv: Interview, id: string) => c.read(iv).readings.find((r) => r.subject.id === id)!.clarity;

describe("choosing the next question", () => {
  test("starts with the heaviest empty subject", () => expect(c.read(c.start("A thing.")).next!.subject.id).toBe("who"));
  test("a specific answer moves on, a vague one is questioned", () => {
    expect(c.read(say("A thing.", ["who", "Dana Reyes, who works on Pine Street."])).next!.subject.id).not.toBe("who");
    expect(c.read(say("A thing.", ["who", "Everyone who hates waste."])).next!.text).toContain("“Everyone”");
  });
  test("stays for one follow-up, then moves on", () => {
    const iv = say("A thing.", ["who", "Everyone who hates waste."]);
    expect(c.read(iv).next!.subject.id).toBe("who");
    expect(c.read(c.answer(iv, "who", "Users, probably.")).next!.subject.id).not.toBe("who");
  });
  test("asks for the missing piece and not the whole question again", () => expect(c.read(say("A thing.", ["who", "Dana Reyes."]), "who").next!.text).toContain("Where would you find"));
  test("a prediction is questioned before a vague word", () => expect(c.read(say("A thing.", ["proof", "People would love it."])).next!.text).toContain("is a prediction"));
  test("half a name is worth half", () => {
    expect(clarity(say("A thing.", ["who", "The baker downstairs."]), "who")).toBeCloseTo(0.55);
    expect(clarity(say("A thing.", ["who", "It is Dana."]), "who")).toBeCloseTo(0.8);
  });
  test("something said in passing helps but does not settle it", () => expect(clarity(c.start("A shelf for Dana Reyes on Pine Street."), "who")).toBe(0.5));
  test("not knowing is an honest zero", () => expect(clarity(say("A thing.", ["proof", "I don't know, maybe 10"]), "proof")).toBe(0));
  test("stops asking instead of nagging", () => {
    let iv = c.start("A thing."), turns = 0;
    for (let s = c.read(iv); s.next; s = c.read(iv)) { iv = c.answer(iv, s.next.subject.id, "Stuff."); if (++turns > 40) break; }
    expect(turns).toBeLessThan(20);
  });
  test("a subject left blank is not asked about again", () => expect(c.read(idea.subjects.reduce((iv, s) => c.leaveBlank(iv, s.id), c.start("A thing."))).next).toBeUndefined());
  test("a correction works in both directions", () => {
    const iv = say("A thing.", ["who", "We met brook at noon."]);
    expect(clarity({ ...iv, names: ["brook"] }, "who")).toBeGreaterThan(clarity(iv, "who"));
    const wrong = say("A thing.", ["who", "We met Brook."]);
    expect(clarity({ ...wrong, ignored: ["Brook"] }, "who")).toBeLessThan(clarity(wrong, "who"));
  });
  test("a name with odd characters is taken literally", () => expect(() => c.read({ ...c.start("Hi (a+b"), names: ["(a+b"] })).not.toThrow());
});

describe("contradictions", () => {
  const due: [string, string][] = [["when", "In two weeks."], ["step", "Next month I start."]];
  test("a first step after the deadline", () => {
    expect(c.conflicts(say("A thing.", ...due))).toHaveLength(1);
    expect(clarity(say("A thing.", ...due), "when")).toBeLessThanOrEqual(0.35);
  });
  test("something ruled out and then used", () => expect(c.conflicts(say("A thing.", ["limits", "No app."], ["step", "I build the app tomorrow."]))[0].second).toBe("app"));
  test("ruling the same thing out twice is consistent", () => expect(c.conflicts(say("A thing with no app.", ["limits", "No app."]))).toEqual([]));
  test("one person and everyone", () => expect(c.conflicts(say("A thing.", ["who", "It is for Dana."], ["step", "Tomorrow I tell everyone."]))).toHaveLength(1));
  test("narrowing an answer is not a contradiction, and the vague one leaves the brief", () => {
    const iv = say("A thing.", ["who", "Everyone who hates waste."], ["who", "Dana Reyes, on Pine Street."]);
    expect(c.conflicts(iv)).toEqual([]);
    expect(c.brief(iv)[0].quotes.map((q) => q.answer)).toEqual([2]);
  });
  test("two counts of one thing, but a target may differ", () => {
    expect(c.conflicts(say("A thing.", ["trouble", "We lost 14 croissants."], ["today", "They bin 6 croissants."]))).toHaveLength(1);
    expect(c.conflicts(say("A thing.", ["trouble", "We lost 14 croissants."], ["proof", "Only 3 croissants."]))).toEqual([]);
  });
  test("dropping one answer reopens its subject", () => {
    const iv = c.drop(say("A thing.", ...due), 2);
    expect(c.conflicts(iv)).toEqual([]); expect(clarity(iv, "step")).toBe(0);
  });
  test("a settled contradiction stays settled", () => { const iv = say("A thing.", ...due); expect(c.conflicts(c.settle(iv, c.conflicts(iv)[0].key))).toEqual([]); });
});

describe("the brief", () => {
  const iv = say("A shelf.", ["who", "Dana Reyes."]);
  test("uses only words the person wrote", () => { for (const l of c.brief(iv)) for (const q of l.quotes) expect(iv.answers.find((a) => a.id === q.answer)!.text).toContain(q.text); });
  test("leaves gaps blank in Markdown and notes where each line came from", () => {
    const md = c.markdown(iv);
    expect(md).toStartWith("# A shelf.\n");
    expect(md).toContain("**It is for**\n\nDana Reyes.[^1]");
    expect(md.match(/\\_\\_/g)!.length).toBeGreaterThan(6);
    expect(md).toContain("[^1]: Answer to: Who is it for? Start with one person.");
  });
  test("gives two answers that both count a line each", () => expect(c.markdown(say("A shelf.", ["who", "The baker"], ["who", "Dana Reyes"]))).toContain("The baker[^1]\n\nDana Reyes[^2]"));
  test("survives being saved and opened again", () => expect(c.read(JSON.parse(JSON.stringify(iv)))).toEqual(c.read(iv)));
});

test("the score can be satisfied: the goldfish gets everything", () => {
  const fish = SAMPLES.find((s) => s.id === "goldfish")!;
  const s = c.read(say(fish.text, ...Object.entries(fish.replies).map(([id, t]) => [id, t[0]] as [string, string])));
  expect(s.conflicts).toEqual([]); expect(s.clear).toBe(100);
});

describe("a guide of your own", () => {
  const b = interviewer(bugReport);
  test("uses its own kinds of word", () => {
    const s = b.read(b.answer(b.start("The export is broken."), "where", "Version 2.4.1 on a laptop."));
    expect(s.readings.find((r) => r.subject.id === "where")!.clarity).toBe(1);
  });
  test("runs its own checks", () => {
    let iv = b.start("The export broke in 2.4.1."); iv = b.answer(iv, "where", "Version 2.5.0.");
    expect(b.conflicts(iv)[0].say).toBe("Two different versions are named.");
  });
  test("a mistake in a guide is named", () => {
    const one = idea.subjects[0], bad = (subjects: Guide["subjects"]) => () => interviewer({ ...idea, subjects });
    expect(bad([])).toThrow("no subjects"); expect(bad([one, one])).toThrow('"who" twice');
    expect(bad([{ ...one, needs: [] }])).toThrow("no needs"); expect(bad([{ ...one, weight: 0 }])).toThrow("weight above 0");
    expect(() => c.answer(c.start("A thing."), "price", "7")).toThrow("not a subject");
  });
});
