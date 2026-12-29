#!/usr/bin/env bun
/* The interview in a terminal. Words lie behind frost that thins as an answer
   gets specific, the same way the panes work on the web page. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { idea, interviewer, OPENING, prompt, SAMPLES, type Guide, type Interview, type Interviewer, type Kind, type Mark, type State } from "./index";

const HELP = `Clarity Bear, an interviewer for ideas

  clarity-bear                           interview me about an idea
  clarity-bear brief.json                carry on with a saved interview
  clarity-bear --sample goldfish         play with a ready idea (cafe or goldfish)
  clarity-bear --sample cafe --auto      watch one play itself
  clarity-bear --guide bug.ts            use subjects of your own
  clarity-bear --prompt                  print the interview as instructions for a model
  clarity-bear --out notes.md            choose where the brief goes

While it asks
  1, 2, 3      pick an answer          /blank   leave this one blank
  /back        take back an answer     /brief   read the brief so far
  /ask proof   go to a subject         /done    save the brief and stop
`;

const tty = !!process.stdout.isTTY, color = (tty || !!process.env.FORCE_COLOR) && !process.env.NO_COLOR;
const paint = (code: string) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const quiet = paint("38;5;245"), dim = paint("38;5;240"), bold = paint("1"), pink = paint("38;5;217"), blue = paint("38;5;111");
/** Blue marks a word that counts, pink one that could mean anything. */
const TONE: Partial<Record<Kind, (s: string) => string>> = { person: blue, role: blue, number: blue, time: blue, place: blue, vague: pink, guess: pink };
const NAME: Partial<Record<Kind, string>> = { person: "a name", role: "a role", number: "a number", time: "a time", place: "a place", vague: "a vague word", guess: "a guess", event: "something that happened", limit: "something ruled out" };

export function tinted(text: string, marks: Mark[]): string {
  let out = "", at = 0;
  for (const m of marks) { out += text.slice(at, m.start) + (TONE[m.kind] ?? bold)(m.text); at = m.end; }
  return out + text.slice(at);
}

/** Text behind frost. Which letters show depends only on where they are, so
    the same answers always look the same. */
export function frosted(text: string, clarity: number, width: number, row = 0): string {
  const line = text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width);
  if (clarity >= 0.995) return line;
  const show = text ? clarity * clarity : 0;
  return [...line].map((ch, i) => (((i * 7919 + row * 104729 + ((i * i) % 97) * 31) % 1000) / 1000 < show ? ch : ch === " " ? "░" : "▒")).join("");
}

function panes(c: Interviewer, iv: Interview, s: State, from?: State, k = 1): string {
  const width = Math.max(30, Math.min(66, (process.stdout.columns ?? 84) - 24)), clash = new Set(s.conflicts.flatMap((x) => [x.a.subject, x.b.subject]));
  const label = Math.max(...c.guide.subjects.map((x) => x.line.length));
  const rows = s.readings.map((r, i) => {
    const was = from?.readings[i].clarity ?? r.clarity, now = was + (r.clarity - was) * k, text = r.sources.map((x) => x.quote).join(" "), body = frosted(text, now, width, i);
    const name = r.subject.line.padEnd(label);
    return `  ${clash.has(r.subject.id) ? pink(name) : s.next?.subject.id === r.subject.id ? bold(name) : quiet(name)}  ${now >= 0.995 ? tinted(body, c.marks(iv, text).filter((m) => m.end < width)) : clash.has(r.subject.id) ? pink(body) : dim(body)}`;
  });
  const clear = Math.round((from?.clear ?? s.clear) + (s.clear - (from?.clear ?? s.clear)) * k);
  return [`  ${bold(iv.answers[0].text)}`, "", ...rows, "", `  ${" ".repeat(label)}  ${bold(`${clear}%`)} ${quiet("clear")}`, ""].join("\n");
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function show(c: Interviewer, iv: Interview, s: State, from?: State) {
  const frames = tty && from ? 9 : 1;
  for (let f = 1; f <= frames; f++) {
    if (tty) process.stdout.write("\x1b[H\x1b[J\n"); else process.stdout.write("\n");
    process.stdout.write(`${panes(c, iv, s, from, f / frames)}\n`);
    if (f < frames) await pause(38);
  }
}

function noticed(c: Interviewer, iv: Interview): string {
  const last = iv.answers.at(-1)!;
  if (last.subject === OPENING || last.dropped) return "";
  const marks = c.marks(iv, last.text), kinds = [...new Set(marks.map((m) => m.kind))].map((k) => (TONE[k] ?? bold)(NAME[k] ?? `${/^[aeiou]/.test(k) ? "an" : "a"} ${k}`));
  const seen = kinds.length ? `I see ${kinds.length > 1 ? `${kinds.slice(0, -1).join(", ")} and ${kinds.at(-1)}` : kinds[0]}.` : "I see nothing I have a rule for.";
  return `  ${seen} ${quiet(`I cannot tell ${c.subject(last.subject).blind}.`)}\n\n`;
}

/** One line of input at a time, from a keyboard or a pipe. */
function reader() {
  const rl = createInterface({ input: process.stdin, output: tty ? process.stdout : undefined, prompt: tty ? `  ${blue("ʕ•ᴥ•ʔ")} ` : "" });
  const lines = rl[Symbol.asyncIterator]();
  return { next: async (): Promise<string | undefined> => { rl.prompt(); const l = await lines.next(); return l.done ? undefined : String(l.value).trim(); }, close: () => rl.close() };
}

const fail = (message: string): never => { console.error(`clarity-bear: ${message}`); process.exit(1); };
const free = (path: string) => { let p = path; for (let n = 2; existsSync(p); n++) p = path.replace(/(\.md)?$/, `-${n}$1`); return p; };

export async function main(argv: string[]) {
  const opt: Record<string, string | true> = {}, rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (["--out", "--guide", "--sample"].includes(a)) opt[a] = argv[++i] ?? fail(`${a} needs a value.`);
    else if (["--auto", "--prompt", "--help", "-h"].includes(a)) opt[a] = true;
    else if (a.startsWith("-")) fail(`there is no option ${a}. Try --help.`);
    else rest.push(a);
  }
  if (opt["--help"] || opt["-h"]) return void process.stdout.write(HELP);

  let guide: Guide = idea;
  if (opt["--guide"]) {
    const file = resolve(String(opt["--guide"]));
    if (!existsSync(file)) fail(`there is no guide at ${file}.`);
    guide = (await import(pathToFileURL(file).href)).default ?? fail(`${file} has to export a guide as its default.`);
  }
  const c = interviewer(guide), sample = opt["--sample"] ? SAMPLES.find((s) => s.id === opt["--sample"]) ?? fail(`there is no sample called ${opt["--sample"]}. There is ${SAMPLES.map((s) => s.id).join(" and ")}.`) : undefined;
  if (sample && guide !== idea) fail("the samples only fit the built-in guide.");

  let iv: Interview | undefined;
  if (rest[0]) {
    try { iv = JSON.parse(readFileSync(rest[0], "utf8")) as Interview; c.read(iv); } catch (e) { fail(`could not carry on from ${rest[0]}. ${(e as Error).message}`); }
  } else if (sample) iv = c.start(sample.text);
  if (opt["--prompt"]) return void process.stdout.write(prompt(c, iv));

  if (opt["--auto"]) {
    if (!sample || !iv) return fail("--auto needs a --sample to play.");
    let state = c.read(iv); await show(c, iv, state);
    for (let n = 0; state.next && n < 20; n++) {
      const reply = sample.replies[state.next.subject.id].at(-1)!;
      process.stdout.write(`${noticed(c, iv)}  ${bold(state.next.text)}\n`); if (tty) await pause(900);
      process.stdout.write(`  ${blue(">")} ${reply}\n`); if (tty) await pause(900);
      const was = state; iv = c.answer(iv, state.next.subject.id, reply); state = c.read(iv); await show(c, iv, state, was);
    }
    return void process.stdout.write(`${noticed(c, iv)}  I have nothing larger to ask. Nothing here has judged the idea.\n`);
  }

  const input = reader();
  if (!iv) {
    process.stdout.write(`\n  ${bold(guide.opening)}\n`);
    const first = await input.next();
    if (!first) { input.close(); return; }
    iv = c.start(first);
  }
  let talk: Interview = iv, asked: string | undefined, was: State | undefined, note = "";
  for (;;) {
    const state: State = c.read(talk, asked), clash = state.conflicts[0], used = new Set(talk.answers.map((a) => a.text));
    await show(c, talk, state, was); was = undefined;
    process.stdout.write(noticed(c, talk));
    if (note) { process.stdout.write(`  ${pink(note)}\n\n`); note = ""; }
    if (!clash && !state.next) { process.stdout.write(`  ${bold("I have nothing larger to ask.")}\n  ${quiet("Nothing here has judged the idea.")}\n\n`); break; }
    const choices = clash ? [clash.a.text, clash.b.text, "Both. They fit together."] : (sample?.replies[state.next!.subject.id] ?? []).filter((t) => !used.has(t));
    process.stdout.write(clash ? `  ${bold("These two do not fit. Which one stays?")}\n  ${quiet(clash.say)}\n` : `  ${bold(state.next!.text)}\n`);
    choices.forEach((t, i) => process.stdout.write(`  ${blue(String(i + 1))}  ${t}\n`));
    if (!clash && !choices.length && state.next!.subject.starters) process.stdout.write(`  ${quiet(`Begin with “${state.next!.subject.starters.map((x) => `${x.trim()}…`).join("” or “")}”`)}\n`);
    process.stdout.write("\n");

    const line = await input.next();
    if (line === undefined || line === "/done") break;
    if (!line) continue;
    const [cmd, arg] = line.split(/\s+/);
    if (cmd === "/help") { process.stdout.write(`\n${HELP}`); if (tty) await input.next(); continue; }
    if (cmd === "/back") { talk = c.takeBack(talk); asked = undefined; continue; }
    if (cmd === "/brief") { process.stdout.write(`\n${c.markdown(talk)}\n`); if (tty) await input.next(); continue; }
    if (cmd === "/ask") { if (guide.subjects.some((s) => s.id === arg)) asked = arg; else note = `Choose one of ${guide.subjects.map((s) => s.id).join(", ")}.`; continue; }
    if (cmd === "/blank" && !clash) { talk = c.leaveBlank(talk, state.next!.subject.id); asked = undefined; continue; }
    if (cmd.startsWith("/")) { note = `There is no ${cmd} here. Try /help.`; continue; }
    was = state;
    const picked = /^\d$/.test(line) ? choices[Number(line) - 1] : undefined;
    if (clash) {
      if (!picked) { note = "Press 1, 2 or 3."; was = undefined; continue; }
      const [keepA, keepB] = [picked === clash.a.text, picked === clash.b.text], lose = keepA ? clash.b : clash.a;
      talk = (keepA || keepB) && lose.subject !== OPENING ? c.drop(talk, lose.id) : c.settle(talk, clash.key);
    } else talk = c.answer(talk, state.next!.subject.id, picked ?? line);
    asked = undefined;
  }
  input.close();
  if (talk.answers.length < 2) return;
  const out = opt["--out"] ? String(opt["--out"]) : rest[0] ? rest[0].replace(/(\.json)?$/, ".md") : free("brief.md"), json = `${out.replace(/\.md$/, "")}.json`;
  writeFileSync(out, c.markdown(talk)); writeFileSync(json, `${JSON.stringify(talk, null, 2)}\n`);
  process.stdout.write(`  Your brief is in ${bold(out)}. To carry on later, run it with ${bold(json)}.\n`);
}

if (import.meta.main) await main(process.argv.slice(2));
