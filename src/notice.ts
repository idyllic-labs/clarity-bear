/* Finds the kinds of thing a rule can find in a sentence. It knows spelling
   and word order. It does not know what any of the words mean. */

export type BuiltIn = "person" | "role" | "number" | "time" | "place" | "event" | "limit" | "vague" | "guess";
/** One of the built-in kinds, or a name of your own. */
export type Kind = BuiltIn | (string & {});
/** Some words the rules found, and where. */
export type Mark = { kind: Kind; start: number; end: number; text: string };
/** A rule of your own. It runs before the built-in ones, so its words are its. */
export type Rule = { kind: Kind; pattern: RegExp };

const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)days?";
const MONTH = "(?:january|february|april|june|july|august|september|october|november|december)";
const UNIT = "(?:seconds?|minutes?|mins?|hours?|days?|nights?|weeks?|weekends?|months?|years?)";
const DIGITS = "\\d+(?:[.,]\\d+)*";
const COUNT = `(?:${DIGITS}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred)`;
const ONE = `(?:${COUNT}|an?|one|half an?)`;

const TIME = [
  `(?:(?:on|by|before|until) )?(?:(?:${MONTH}|march|may) \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2} (?:${MONTH}|march|may))\\b`,
  `(?:every|each|last|next|this|by|until|before|on) (?:(?:${DAY}|${MONTH})|(?:day|morning|evening|afternoon|night|week|weekend|month|year|spring|summer|autumn|winter))`,
  `(?:in|within|for|after) ${ONE} ${UNIT}`, `${ONE} ${UNIT}(?: ago| a (?:day|week|month))?`, `(?:once|twice|${COUNT} times) an? (?:hour|day|week|month|year)`,
  `(?:at )?\\d{1,2}(?::\\d\\d)? ?(?:am|pm)\\b`, `(?:in|by|last|next|until) (?:march|may)`,
  DAY, MONTH, "today", "tonight", "tomorrow", "yesterday", "daily", "weekly", "monthly",
];
const PLACES = "kitchen|office|school|classroom|shop|store|café|cafe|bakery|library|clinic|warehouse|church|garage|workshop|market|station|street|building|hall|house|home|park|farm|studio|counter";
const ROLES = "mother|mum|mom|father|dad|grandmother|grandfather|sister|brother|wife|husband|partner|friend|neighbou?r|colleague|boss|manager|owner|teacher|student|nurse|doctor|driver|baker|cook|chef|volunteer|librarian|parent|tenant|landlord|gardener|musician|designer|engineer|developer|cashier|barista|farmer|carer|coach|writer|editor|accountant|electrician|plumber";
const PAST = "threw|lost|forgot|missed|broke|spent|went|came|got|gave|took|left|sold|bought|paid|made|did|had|was|were|told|said|asked|found|ran|wrote|sent|waited|called|tried|gave up|quit|drove|walked|\\w{3,}ed";
const VAGUE = "everyone|everybody|anyone|anybody|people|nobody|something|somehow|stuff|things?|better|easier|faster|smarter|simpler|nicer?|good|great|cool|amazing|improve[sd]?|optimi[sz]e|streamline|seamless(?:ly)?|innovative|efficient(?:ly)?|modern|intuitive|powerful|engagement|impact|solution|platform|users|soon|later|eventually|sometime|whenever|asap|a lot|lots|many|several|various|some|sort of|kind of|etc";
const GUESS = "(?:would|will|might|could) (?:probably |definitely |really )?(?:love|like|want|use|pay|buy|benefit|need|enjoy)|probably|maybe|hopefully|i think|i guess";

/** Capital letters that do not start a name. */
const NOT_NAMES = new Set("I I'm I'd I'll I've A An The This That These Those It Its It's He She They We You My Our Your His Her Their There Then When What Who Why How If In On At By For From To And But Or So No Not Nothing Every Everyone Everybody Anyone Someone Something One Two Three Four Five Six Seven Eight Nine Ten Last Next Before After Until Within Once Twice Maybe Probably Only Just Some Many Most All Each Today Tomorrow Yesterday Tonight Yes OK As With Without Because AI TV PDF UK US USA English French Spanish German Excel Google WhatsApp Slack Instagram Facebook Notion ChatGPT Claude YouTube Zoom Word January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday Mondays Tuesdays Wednesdays Thursdays Fridays Saturdays Sundays".split(" "));

const CAP = "[A-ZÀ-Þ][a-zà-ÿ'’]+(?: [A-ZÀ-Þ][a-zà-ÿ'’]+)*";

/** Every mark in a text, in order. Marks never overlap. */
export function notice(text: string, rules: Rule[] = []): Mark[] {
  const marks: Mark[] = [];
  const free = (a: number, b: number) => marks.every((m) => b <= m.start || a >= m.end);
  const add = (kind: Kind, start: number, found: string) => {
    if (found && free(start, start + found.length)) marks.push({ kind, start, end: start + found.length, text: found });
  };
  const all = (kind: Kind, source: string, flags = "gi") => {
    for (const m of text.matchAll(new RegExp(`(?<![\\w’'])(?:${source})(?![\\w])`, flags))) add(kind, m.index, m[0]);
  };

  for (const { kind, pattern } of rules) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    for (const m of text.matchAll(new RegExp(pattern.source, flags))) add(kind, m.index, m[0]);
  }
  // The order matters. A word belongs to the first rule that claims it, so
  // "in 20 minutes" is a time before 20 can be a number.
  for (const t of TIME) all("time", t);
  all("limit", "(?:no|not|without|never|won['’]t|will not|leaves? out|nothing) (?:have |need |be |do |use |include |send |sell )?(?:an? |any |the )?[a-zà-ÿ]{3,}");
  for (const m of text.matchAll(new RegExp(`\\b(?:[Ii]n|[Aa]t|[Nn]ear|[Oo]n|[Ff]rom|[Oo]utside) (?:the )?(${CAP})`, "g"))) {
    if (!NOT_NAMES.has(m[1].split(" ")[0])) add("place", m.index + m[0].lastIndexOf(m[1]), m[1]);
  }
  for (const m of text.matchAll(new RegExp(CAP, "g"))) {
    // Drop ordinary words that carry a capital only because they come first.
    const words = m[0].split(" ");
    let at = m.index;
    while (words.length && NOT_NAMES.has(words[0].replace("’", "'"))) at += words.shift()!.length + 1;
    const name = words.join(" ").replace(/['’]s$/, "");
    const opens = at === 0 || /[.!?]\s+$/.test(text.slice(0, at));
    const next = text.slice(at + words.join(" ").length);
    if (name && (!opens || words.length > 1 || /['’]s$/.test(words[0] ?? "") || /^(?:,| and [A-Z]| who\b| is\b| has\b| runs\b| does\b| will\b)/.test(next) || new RegExp(`^ (?:${PAST})\\b`).test(next))) add("person", at, name);
  }
  all("guess", GUESS);
  all("number", `[$£€]${DIGITS}|${DIGITS}%|${COUNT}`);
  all("role", `(?:${ROLES})s?`);
  all("place", PLACES);
  // "Faster" is vague alone. "Faster, 40 minutes down to 10" is a claim.
  const measured = marks.some((m) => m.kind === "number" || (m.kind === "time" && /\d|two|three|ten/.test(m.text)));
  all("vague", measured ? VAGUE.replace("better|easier|faster|", "") : VAGUE);
  // A past verb counts as an event when the sentence also says who or when.
  for (const m of text.matchAll(/[^.!?]+/g)) {
    const inside = marks.filter((k) => k.start >= m.index && k.end <= m.index + m[0].length);
    const verb = new RegExp(`\\b(?:${PAST})\\b`, "i").exec(m[0]);
    if (verb && inside.some((k) => k.kind === "time" || k.kind === "person")) add("event", m.index + verb.index, verb[0]);
  }
  return marks.sort((a, b) => a.start - b.start);
}

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const DAYS: Record<string, number> = { second: 0, minute: 0, min: 0, hour: 0, day: 1, night: 1, week: 7, weekend: 7, month: 30, year: 365 };

/** How many days away a time is, when the words say so. "By June" does not. */
export function daysAway(time: string): number | undefined {
  const t = time.toLowerCase();
  if (/ago|last|yesterday|every|each| a (day|week|month)$/.test(t)) return;
  if (/today|tonight/.test(t)) return 0;
  if (/tomorrow/.test(t)) return 1;
  if (new RegExp(`^(?:by |on |before |until |this )?${DAY}$`).test(t)) return 7;
  const m = t.match(/(?:in|within|after|next)? ?(\d+|[a-z]+)? ?(second|minute|min|hour|day|night|week|weekend|month|year)s?$/);
  if (!m || (!/^(in|within|after|next)/.test(t))) return;
  const n = t.startsWith("next") ? 1 : Number(m[1]) || WORDS[m[1] ?? ""];
  return n ? n * DAYS[m[2]] : undefined;
}
