import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { idea, interviewer, prompt } from "../src";
import { frosted } from "../src/cli";

const dir = mkdtempSync(join(tmpdir(), "clarity-")), cli = join(import.meta.dir, "../src/cli.ts");
afterAll(() => rmSync(dir, { recursive: true }));
const run = (args: string[], typed = "") => { const p = Bun.spawnSync(["bun", cli, ...args], { cwd: dir, stdin: Buffer.from(typed), env: { ...process.env, NO_COLOR: "1" } }); return { out: p.stdout.toString(), err: p.stderr.toString(), code: p.exitCode }; };

describe("in a terminal", () => {
  test("an interview ends in a brief and a file to carry on from", () => {
    const { out } = run([], "A shelf for tools\nMy neighbour Dana on Pine Street\n/blank\n/done\n");
    expect(out).toContain("Your brief is in brief.md");
    expect(readFileSync(join(dir, "brief.md"), "utf8")).toContain("My neighbour Dana on Pine Street[^1]");
    expect(run(["brief.json"], "/done\n").out).toContain("My neighbour Dana on Pine Street");
    expect(existsSync(join(dir, "brief-2.md"))).toBe(false);
  });
  test("a second brief does not overwrite the first", () => { run([], "Another\nDana\n/done\n"); expect(existsSync(join(dir, "brief-3.md")) || existsSync(join(dir, "brief-2.md"))).toBe(true); });
  test("a contradiction has to be settled before it goes on", () => {
    const { out } = run(["--sample", "cafe"], "/ask when\nIn two weeks\n/ask step\nNext month I start\nhm\n1\n/done\n");
    expect(out).toContain("These two do not fit."); expect(out).toContain("Press 1, 2 or 3.");
  });
  test("a guide of your own", () => expect(run(["--guide", join(import.meta.dir, "../examples/bug-report.ts")], "Export is broken\n/done\n").out).toContain("What did you do just before it broke?"));
  test("mistakes are explained", () => {
    expect(run(["--guide", "nowhere.ts"])).toMatchObject({ code: 1 }); expect(run(["--guide", "nowhere.ts"]).err).toContain("there is no guide at");
    expect(run(["--loud"]).err).toContain("there is no option --loud"); expect(run(["missing.json"]).err).toContain("could not carry on from missing.json");
  });
  test("nothing typed, nothing written", () => expect(run([], "").code).toBe(0));
});

test("frost hides an empty answer completely and a clear one not at all", () => {
  expect(frosted("", 0, 8)).toBe("░░░░░░░░"); expect(frosted("Dana", 1, 6)).toBe("Dana  "); expect(frosted("Dana", 0, 4)).toBe("▒▒▒▒");
});

describe("the prompt", () => {
  const c = interviewer(idea);
  test("carries every subject, need and limit", () => { const p = prompt(c); for (const s of idea.subjects) { expect(p).toContain(s.line); expect(p).toContain(s.blind); for (const n of s.needs) expect(p).toContain(n.ask); } });
  test("carries on from an interview", () => {
    const p = prompt(c, c.leaveBlank(c.answer(c.start("A shelf."), "who", "The baker."), "when"));
    expect(p).toContain("It is for: partial. “The baker.” Still needed: Can you name one of them?"); expect(p).toContain("It is needed: I left this blank.");
  });
});
