import { describe, expect, test } from "bun:test";
import { daysAway, notice, SAMPLES } from "../src";

const kinds = (t: string) => notice(t).map((m) => `${m.kind}:${m.text}`);

describe("what a rule can notice", () => {
  test("a name, a place, a count, a day and an event", () => expect(kinds("Last Tuesday Dana threw out 14 croissants in Leeds.")).toEqual(["time:Last Tuesday", "person:Dana", "event:threw", "number:14", "place:Leeds"]));
  test("a capital at the start of a sentence is not a name by itself", () => {
    expect(kinds("This works. Nothing does. Croissants rise.")).not.toContain("person:Croissants");
    expect(kinds("Dana threw it out.")).toContain("person:Dana");
    expect(kinds("Harold, who lives in the pond.")).toContain("person:Harold");
  });
  test("a product is not a person, and neither is a month", () => expect(kinds("We keep it in Excel until June.").some((k) => k.startsWith("person"))).toBe(false));
  test("a duration is a time and is not counted twice", () => expect(kinds("It takes 20 minutes.")).toEqual(["time:20 minutes"]));
  test("faster is vague until it has a number", () => {
    expect(kinds("It should be faster.")).toContain("vague:faster");
    expect(kinds("It is faster, from 40 to 10.")).not.toContain("vague:faster");
  });
  test("a prediction is a guess", () => expect(kinds("They would love it.")).toContain("guess:would love"));
  test("nothing to find", () => { expect(notice("")).toEqual([]); expect(notice("???")).toEqual([]); });
  test("a rule of your own goes first", () => expect(notice("Broke in 2.4.1", [{ kind: "version", pattern: /\d+\.\d+\.\d+/ }])).toContainEqual({ kind: "version", start: 9, end: 14, text: "2.4.1" }));
  test("marks never overlap", () => {
    for (const s of SAMPLES) for (const t of Object.values(s.replies).flat()) { const m = notice(t); for (let i = 1; i < m.length; i++) expect(m[i].start).toBeGreaterThanOrEqual(m[i - 1].end); }
  });
  test("days away, only when the words say so", () => {
    expect(daysAway("in two weeks")).toBe(14); expect(daysAway("Next month")).toBe(30); expect(daysAway("tomorrow")).toBe(1);
    expect(daysAway("before June")).toBeUndefined(); expect(daysAway("every week")).toBeUndefined(); expect(daysAway("20 minutes")).toBeUndefined();
  });
});
