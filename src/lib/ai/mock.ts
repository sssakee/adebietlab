// Deterministic stand-ins for the AI when AI_MOCK=true (no API key needed).
// They derive tasks from the material with simple rules, so the demo still reflects the input.
import type { Adapt, Check, Bloom, Hunt, Misconceptions, PoemFeedback, Questions, Mistake, CreativeFeedback, Feedback, Generation, Grade, GroupPlan, LessonPlan, Task, WordExplanation } from "./schemas";
import { THEMES } from "../groups";
import type { AiMode } from "./prompts/chat";

const DISTRACTORS = ["ғарыш", "компьютер", "мұхит", "пойыз", "телефон"];

function sentences(text: string) {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?…])\s+/))
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.split(" ").length >= 4);
}

const longestWord = (s: string) => (s.match(/[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]+/g) ?? []).sort((a, b) => b.length - a.length)[0] ?? "";

export function mockGenerate(p: { methodSlug: string; material: string; count: number; level: string }): Generation {
  const ss = sentences(p.material);
  if (ss.length < 2)
    return { insufficient_material: true, note: "Материал тым қысқа: кемінде екі толық сөйлем керек.", tasks: [] };

  const tasks: Task[] = [];
  const s0 = ss[0];
  const w0 = longestWord(s0);
  if (w0)
    tasks.push({
      type: "fill_blank",
      prompt: `Бос орынды толтыр: «${s0.replace(w0, "____")}»`,
      options: [],
      answer_key: [w0],
      criteria: "Мәтіндегі сөз дәл жазылса — толық балл.",
      points: 2,
      source_ref: "1-сөйлем",
    });

  const word = longestWord(ss[1]);
  if (word)
    tasks.push({
      type: "single_choice",
      prompt: "Төмендегі сөздердің қайсысы материалда кездеседі?",
      options: [DISTRACTORS[0], word, DISTRACTORS[1], DISTRACTORS[2]],
      answer_key: 1,
      criteria: "Дұрыс нұсқа таңдалса — 1 балл.",
      points: 1,
      source_ref: "2-сөйлем",
    });

  const seq = ss.slice(0, Math.min(4, ss.length));
  if (seq.length >= 3) {
    const shuffled = [...seq].reverse();
    tasks.push({
      type: "ordering",
      prompt: "Сөйлемдерді мәтіндегі ретімен орналастыр.",
      options: shuffled,
      answer_key: seq.map((s) => shuffled.indexOf(s)),
      criteria: "Рет толық дұрыс болса — толық балл.",
      points: 3,
      source_ref: `1–${seq.length}-сөйлемдер`,
    });
  }

  const open: Record<string, [string, string][]> = {
    bloom: [
      ["Түсіну: материалдың негізгі ойын өз сөзіңмен 2–3 сөйлеммен түсіндір.", "Негізгі ой дұрыс анықталды (2), өз сөзімен жазылды (1), мәтінге сілтеме бар (1)."],
      ["Талдау: автор осы ойды қалай жеткізеді? Мәтіннен бір мысал келтір.", "Тәсіл аталды (2), мәтіннен мысал келтірілді (2)."],
      ["Бағалау: мәтіндегі ойға келісесің бе? Неге? Пікіріңді дәлелде.", "Пікір анық (1), кемінде бір дәлел бар (2), мәтінге сүйенген (1)."],
    ],
    sinkvein: [["Негізгі кейіпкерге не ұғымға синквейн құрастыр: зат есім, 2 сын есім, 3 етістік, 4 сөзді сөйлем, 1 синоним.", "Бес жолдың құрылымы сақталған (3), мазмұны мәтінге сай (2)."]],
    venn: [["Мәтіндегі екі кейіпкерді (немесе екі бейнені) Венн диаграммасымен салыстыр: ұқсастығы мен айырмашылығын жаз.", "Кемінде 2 ұқсастық (2), әр жағынан 2 айырмашылық (2), мәтінге сүйенген (1)."]],
    test: [],
  };
  for (const [prompt, criteria] of open[p.methodSlug] ?? open.bloom)
    tasks.push({ type: "open", prompt, options: [], answer_key: null, criteria, points: 4, source_ref: "бүкіл мәтін" });

  return {
    insufficient_material: false,
    note: "Демо режим: тапсырмалар ЖИ-сіз, ережемен жасалды (AI_MOCK=true).",
    tasks: tasks.slice(0, Math.max(1, p.count)),
  };
}

const LEVEL: Record<Task["type"], string> = {
  fill_blank: "Білу және түсіну",
  single_choice: "Білу және түсіну",
  multiple_choice: "Білу және түсіну",
  matching: "Қолдану",
  ordering: "Қолдану",
  open: "Жоғары деңгей дағдылары",
};

/**
 * Demo stand-in for the БЖБ/ТЖБ, essay and inclusive rules the real prompt gives the AI:
 * descriptor-style criteria, an essay or an analysis at the end, and an easier inclusive version.
 */
export function mockAdapt(g: Generation, p: { kind: "lesson" | "bzhb" | "tzhb"; inclusive: boolean; final: "auto" | "essay" | "analysis"; material: string }): Generation {
  let tasks = g.tasks.map((t) => ({ ...t }));
  const summative = p.kind !== "lesson";
  if (summative) {
    const essay = p.final === "essay" || (p.final === "auto" && sentences(p.material).length >= 6);
    const last = essay
      ? { prompt: "Эссе: мәтіннің негізгі ойы бүгінгі өмірге қаншалықты жақын? 80–120 сөзбен жаз. Жоспары: кіріспе, негізгі бөлім (мәтіннен бір дәлел), қорытынды.", criteria: "Тақырыпқа сай өз ойын білдіреді (2), мәтіннен дәлел келтіреді (2), кіріспе, негізгі бөлім, қорытынды сақталған (1), ойы жүйелі, сауатты (1).", points: 6 }
      : { prompt: "Талдау: автор мәтінде қандай көркемдегіш құралды қолданған? Бір мысал тауып, ол оқырманға қандай әсер беретінін 4–5 сөйлеммен түсіндір.", criteria: "Көркемдегіш құралды атайды (1), мәтіннен мысал келтіреді (2), әсерін түсіндіреді (1).", points: 4 };
    tasks = [...tasks.filter((t) => t.type !== "open").slice(0, 3), ...tasks.filter((t) => t.type === "open").slice(0, 1), { type: "open", options: [], answer_key: null, source_ref: "бүкіл мәтін", ...last }];
    tasks = tasks.map((t) => {
      const parts = t.criteria.match(/\(\d+\)/) ? t.criteria.replace(/\.$/, "").split(/(?<=\(\d+\)),\s*/).map((x) => x.replace(/\s*\((\d+)\)$/, " – $1 балл")) : [`${t.criteria.replace(/\s*—.*$/, "").replace(/\.$/, "")} – ${t.points} балл`];
      return { ...t, criteria: `Бағалау критерийі: ${t.prompt.split(/[:.?]/)[0].slice(0, 80)}. Ойлау дағдысының деңгейі: ${LEVEL[t.type]}. Дескриптор: ${parts.join("; ")}` };
    });
  }
  if (p.inclusive)
    tasks = tasks.map((t) => {
      if (t.type === "single_choice" && typeof t.answer_key === "number") {
        const keep = [t.answer_key, ...t.options.map((_, i) => i).filter((i) => i !== t.answer_key)].slice(0, 3).sort((a, b) => a - b);
        return { ...t, options: keep.map((i) => t.options[i]), answer_key: keep.indexOf(t.answer_key), prompt: `${t.prompt} Кеңес: мәтіннің басын қайта оқы.` };
      }
      if (t.type === "open") return { ...t, prompt: "Шағын жазба: мәтін саған несімен ұнады? 3 сөйлем жаз. Сөйлем басы: «Маған … ұнады, себебі …», «Мәтінде … деп жазылған», «Мен … деп ойлаймын».", criteria: summative ? "Бағалау критерийі: Мәтін туралы өз ойын жазады. Ойлау дағдысының деңгейі: Жоғары деңгей дағдылары. Дескриптор: өз ойын айтады – 1 балл; мәтіннен бір мысал келтіреді – 1 балл; 3 сөйлем жазады – 1 балл" : "Өз ойын айтады (1), мәтіннен бір мысал келтіреді (1), 3 сөйлем жазады (1).", points: 3 };
      return { ...t, prompt: `${t.prompt} Кеңес: асықпа, мәтінмен салыстырып тексер.` };
    });
  return { ...g, tasks, note: [g.note, summative ? "БЖБ/ТЖБ үлгісі: деңгейлер аралас, әр тапсырмаға дескриптор." : "", p.inclusive ? "Инклюзивті нұсқа: шарты жеңілдетілді, нұсқа азайды, тірек сөздер берілді." : ""].filter(Boolean).join(" ") };
}

export function mockFeedback(p: { answer: string; points: number }): Feedback {
  const len = p.answer.trim().length;
  if (len < 10) return { suggested_score: 0, feedback: "Жауап тым қысқа. Ойыңды толығырақ жазып, мәтіннен мысал келтір." };
  const score = Math.min(p.points, Math.max(1, Math.round((p.points * len) / 250)));
  return {
    suggested_score: score,
    feedback:
      score >= p.points
        ? "Жауап толық әрі ойың анық. Мәтіннен тағы бір дәйек қоссаң, тіпті жақсы болады."
        : "Жақсы бастама! Ойыңды мәтіннен нақты мысалмен дәлелдеп, қорытынды сөйлем қос.",
  };
}

/** Rule-based stand-in for the AI check: open answers by length, one overall comment from the closed results. */
export function mockGrade(items: { n: number; points: number; answer: string; score: number | null }[]): Grade {
  const open = items.filter((t) => t.score === null);
  const closed = items.filter((t) => t.score !== null);
  const right = closed.filter((t) => t.score === t.points).length;
  return {
    tasks: open.map((t) => {
      const f = mockFeedback({ answer: t.answer, points: t.points });
      return { n: t.n, score: f.suggested_score, feedback: f.feedback };
    }),
    summary: `Демо режим: бұл ЖИ-сіз ережемен берілген пікір. ${closed.length ? `Дұрыс жауап берген жабық сұрақ: ${right} / ${closed.length}. ` : ""}${right === closed.length ? "Жақсы жұмыс, осылай жалғастыр!" : "Қате кеткен сұрақтардың тақырыбын мәтіннен қайта оқып шық."}`,
  };
}

export function mockChat(mode: Exclude<AiMode, "off">, question: string, title?: string): string {
  const q = question.toLowerCase();
  const about = title ? `«${title}» шығармасында` : "мәтінде";
  if (q.includes("мағына") || q.includes("сөз"))
    return mode === "limited"
      ? `Жақсы сұрақ! Алдымен сол сөз тұрған сөйлемді қайта оқып көрші. ${about} оның алдында және артында не айтылған? Сөздің түбірін тапсаң, мағынасын болжауға болады.`
      : `Сөздің мағынасын табу үшін оның түбіріне және сөйлемдегі орнына қара. ${about} сөз қай контексте тұрғанын айтшы — бірге талдайық. Түсіндірме сөздікпен де тексеріп көр.`;
  if (q.includes("кейіпкер"))
    return `Кейіпкерді түсіну үшін үш нәрсеге қара: ол не істейді, не айтады, басқалар ол туралы не дейді. ${about} кейіпкердің бір әрекетін тауып, «ол неге олай істеді?» деп сұрап көр. Сенің ойың қандай?`;
  if (q.includes("бастаймын") || q.includes("тапсырма"))
    return `Тапсырманың шартын қайта оқып, ондағы негізгі етістікті (сипатта, салыстыр, дәлелде) тап. Сосын мәтіннен соған қатысты бір үзінді белгіле. Қай қадамнан бастағың келеді?`;
  return `Қызық сұрақ! ${about} осыған қатысты қандай жерді байқадың? Алдымен өз болжамыңды айтшы, сосын бірге тексереміз. (Демо режим: бұл ЖИ-сіз дайын жауап.)`;
}

/** Demo mode has no dictionary behind it, so it says so instead of inventing a meaning. */
export function mockWord(word: string): WordExplanation {
  return { known: true, meaning: `Демо режим: «${word}» сөзінің шын түсіндірмесін ЖИ кілті қосылғанда көресің.`, example: "" };
}

export function mockPersona(name: string): string {
  return `Сәлем! Мен — ${name}. (Демо режим: бұл ЖИ-сіз дайын жауап. ЖИ кілті қосылғанда мен шығарманың мазмұнына сүйеніп, сұрағыңа өз атымнан жауап беремін.) Ал сен шығармадағы қай оқиғаны есте сақтадың?`;
}

export function mockCreative(text: string): CreativeFeedback {
  const n = text.split(/\s+/).filter(Boolean).length;
  return {
    scores: n < 40 ? [1, 1, 1] : [2, 1, 2],
    comment: `Демо режим: бұл ЖИ-сіз ережемен берілген пікір. Жұмысың ${n} сөзден тұрады${n < 40 ? ", ойыңды кеңейтуге болады" : ", ойың толық жазылған"}.`,
    tip: "Кейіпкердің бір сөзін не ісін мысалға алып, ойыңды дәлелде.",
  };
}

/** Demo group plan: names from a ready theme, and the usual group-work tasks in turn. */
export function mockGroups(count: number, topic: string): GroupPlan {
  const about = topic ? `«${topic.slice(0, 60)}» тақырыбы бойынша` : "Мәтін бойынша";
  const tasks = [
    `${about} басты кейіпкерге мінездеме беріңіз: мінезін көрсететін 3 әрекетін мәтіннен табыңыз.`,
    `${about} көркемдегіш құралдарды (теңеу, эпитет, кейіптеу) тауып, кестеге жазыңыз.`,
    `${about} кластер құрастырып, постерге салыңыз.`,
    `${about} басқа топтарға 3 сұрақ құрастырыңыз: біреуі «Неге?» деп басталсын.`,
    `${about} негізгі ойды бір сөйлеммен жазып, оны 2 дәлелмен қорғаңыз.`,
    `${about} синквейн құрастырыңыз.`,
    `${about} оқиғаны басқа кейіпкердің көзімен қысқа айтып беріңіз.`,
    `${about} шығармадағы бір көріністі сахналап көрсетіңіз.`,
  ];
  const look = THEMES[3].groups;
  return { groups: Array.from({ length: count }, (_, i) => ({ ...look[i], motto: "Бірлік бар жерде — білім бар!", task: tasks[i] })) };
}

/** Demo ҚМЖ: the usual three stages around the set's own tasks. */
export function mockLessonPlan(p: { title: string; objective: string; tasks: number }): LessonPlan {
  const nums = Array.from({ length: p.tasks }, (_, i) => i + 1).join(", ");
  return {
    topic: p.title,
    objectives: [p.objective || "Шығарманың тақырыбы мен идеясын анықтау"],
    goals: { all: "Шығарманың мазмұнын айтып, негізгі кейіпкерлерді атайды.", most: "Тақырып пен идеяны мәтіннен мысалмен дәлелдейді.", some: "Шығарманы басқа шығармамен салыстырып, өз пікірін негіздейді." },
    criteria: ["Шығарманың тақырыбын анықтайды", "Мәтіннен дәлел келтіреді", "Өз пікірін дәлелдейді"],
    language: "Пәндік лексика: тақырып, идея, кейіпкер, көркемдегіш құрал. Диалог: «Менің ойымша…», «Мәтінде айтылғандай…»",
    values: "Білім мен ынтымақ: оқушылар бір-бірін тыңдап, бірлесіп жұмыс істейді.",
    stages: [
      { stage: "Сабақтың басы", minutes: 5, teacher: "Сәлемдесу, ынтымақтастық атмосферасын қалыптастыру. «Ой қозғау» сұрағы арқылы тақырыпқа шығу.", students: "Сұраққа жауап беріп, тақырыпты болжайды.", assessment: "Мадақтау, ауызша кері байланыс", resources: "Слайд, тақта" },
      { stage: "Сабақтың ортасы", minutes: 30, teacher: `Жинақтағы ${nums}-тапсырмаларды кезең-кезеңімен береді: алдымен жеке, сосын жұптық, соңында топтық жұмыс.`, students: "Тапсырмаларды орындап, жауабын дәлелдейді, топ болып қорғайды.", assessment: "Дескриптор бойынша бағалау, «Екі жұлдыз, бір тілек»", resources: "ӘдебиетLab тапсырма парағы, мәтін" },
      { stage: "Сабақтың соңы", minutes: 10, teacher: "Сабақты қорытындылау, үй тапсырмасын түсіндіру, рефлексия ұйымдастыру.", students: "«Бүгін мен… білдім, … қиын болды» деп рефлексия жазады.", assessment: "Рефлексия парағы", resources: "Стикерлер" },
    ],
    differentiation: "Қолдау қажет оқушыға тірек сөздер мен үлгі жауап беріледі; қабілетті оқушы қосымша салыстыру тапсырмасын орындайды.",
    reflection: "Сабақ мақсатына жеттік пе? Қай тапсырма қиын болды? Келесі сабақта нені өзгертемін?",
  };
}

export function mockMistake(p: { right: string; source: string }): Mistake {
  return {
    explanation: `Дұрыс жауап — «${p.right}». Сұрақтың сөзін қайта оқып, әр нұсқаны мәтінмен салыстыр.${p.source ? ` Келесі жолы ${p.source} бөлігіне тағы бір қарап шық.` : ""}`,
  };
}

// ---------- studio and lesson helpers ----------

export function mockPoemFeedback(p: { lines: string[]; facts: string }): PoemFeedback {
  const best = [...p.lines].sort((a, b) => b.length - a.length)[0] ?? "";
  return {
    praise: `Демо режим: «${best.slice(0, 60)}» жолы өлеңнің ең толық жолы, ойың анық жеткен.`,
    imagery: "Демо режим: теңеу мен эпитетті «...дай/дей», «...тай/тей» жұрнақтары бар сөздерден ізде. Бір жолға табиғаттан бейне қосып көр.",
    advice: `Сайттың есебі: ${p.facts}. Буын саны өзгеше жолды қайта құрып көр.`,
  };
}

export function mockBloom(p: { question: string }): Bloom {
  const q = p.question.toLowerCase();
  const level = /неге|себеб|салыстыр/.test(q) ? "Талдау" : /дұрыс па|келісесің|баға|пікір/.test(q) ? "Бағалау" : /ойлап тап|жаз|құрастыр/.test(q) ? "Жасау" : /кім|қашан|қай|не\b/.test(q) ? "Есте сақтау" : "Түсіну";
  return { level, why: "Демо режим: сұрақтың етістігі мен сұраулық сөзіне қарап анықталды.", better: "Кейіпкер басқа шешім қабылдаса, оқиға қалай өзгерер еді? Мәтінмен дәлелде." };
}

export function mockHunt(p: { work: string; author: string; genre: string; summary: string }): Hunt {
  const parts = p.summary.split(/(?<=[.!?])\s+/).filter((x) => x.length > 10).slice(0, 4);
  const filler = [`«${p.work}» — оқырманды ойландыратын шығарма.`, "Шығарманың басты ойы бүгін де өзекті.", "Оны оқығанда әр сөздің мәніне назар аудару керек.", "Шығарма сабақта талқылауға лайық."];
  while (parts.length < 4) parts.push(filler[parts.length]);
  const sentences = [`«${p.work}» шығармасының авторы — ${p.author}.`, ...parts.slice(0, 2), `Бұл шығарманың жанры — ертегі емес, ${p.genre === "Роман" ? "өлең" : "роман"}.`, ...parts.slice(2, 4)];
  return {
    sentences: [sentences[0].replace(p.author, p.author === "Абай Құнанбайұлы" ? "Мұхтар Әуезов" : "Абай Құнанбайұлы"), ...sentences.slice(1)],
    wrong: [0, 3],
    fixes: [`Авторы — ${p.author}.`, `Жанры — ${p.genre}.`],
  };
}

export function mockHook(p: { work: string }): Questions {
  return {
    questions: [
      `«${p.work}» шығармасындағы жағдай бүгін сенің сыныбыңда болса, сен не істер едің?`,
      "Досыңның сөзі мен ісі сәйкес келмесе, сен не істейсің? Шығармадағы жағдаймен салыстыр.",
      "Бұл шығарманың басты ойы бүгінгі әлеуметтік желіде қалай естілер еді?",
    ],
  };
}

export function mockDefense(items: { answer: string }[]): Questions {
  const a = items[0]?.answer.split(/\s+/).slice(0, 6).join(" ") ?? "";
  return { questions: [`Сен «${a}...» деп жаздың. Неге олай ойлайсың, мәтіннен мысал келтір.`, "Басқа кейіпкердің көзімен қарасаң, жауабың өзгерер ме еді?"] };
}

export function mockMisconceptions(rows: { prompt: string; right: string; wrong: string[] }[]): Misconceptions {
  return {
    items: rows.slice(0, 3).map((r) => `«${r.prompt.slice(0, 60)}» сұрағында көпшілігі «${r.wrong[0] ?? "басқа жауапты"}» деп ойлайды, дұрысы — «${r.right}». Сабақта осы екеуін мәтінмен салыстырып көрсетіңіз.`),
  };
}

export function mockSummary(level: "simple" | "deep", p: { work: string; author: string; summary: string }): Adapt {
  const first = p.summary.split(/(?<=[.!?])\s+/).slice(0, level === "simple" ? 2 : 4).join(" ");
  return {
    text: level === "simple"
      ? `Демо режим. «${p.work}» — ${p.author} жазған шығарма. ${first}`
      : `Демо режим. «${p.work}» шығармасында ${p.author} маңызды мәселені көтереді. ${first} Шығарманың басты ойын кейіпкерлердің таңдауынан іздеу керек.`,
  };
}

export function mockCheck(p: { work: string; author: string; genre: string }): Check {
  const others = ["Мұхтар Әуезов", "Ахмет Байтұрсынұлы", "Ыбырай Алтынсарин", "Мағжан Жұмабаев", "Абай Құнанбайұлы"].filter((a) => a !== p.author);
  return {
    questions: [
      { q: `«${p.work}» шығармасының авторы кім?`, options: [p.author, ...others.slice(0, 3)], answer: 0 },
      { q: `«${p.work}» қай жанрға жатады?`, options: ["Ертегі", p.genre, "Мысал", "Драма"].map((x, i) => (i !== 1 && x === p.genre ? "Әңгіме" : x)), answer: 1 },
      { q: "Шығарманы түсіну үшін ең алдымен не істеу керек?", options: ["Тек атауын оқу", "Кейіпкерлердің әрекетін және оның себебін қадағалау", "Соңын ғана оқу", "Жылын жаттау"], answer: 1 },
    ],
  };
}

/** Demo OCR: no model reads the picture, so the demo says so instead of inventing text. */
export const mockPageText = (what: "notebook" | "page") => ({
  text:
    what === "notebook"
      ? "(Демо режимі: сурет оқылмады. Шын ЖИ қосылғанда дәптердегі жауабың осы жерге мәтін болып түседі.)"
      : "(Демо режимі: файл оқылмады. Шын ЖИ қосылғанда оқулық бетінің мәтіні осы жерге түседі, ЖИ тапсырманы соған сүйеніп жасайды.) Абайдың «Қыс» өлеңінде қыс ақ киімді, денелі, ақ сақалды шал болып суреттеледі. Ақын табиғат құбылысын адам бейнесінде береді: бұл — кейіптеу.",
});

export const mockThink = (p: { prompt: string; type: string; source: string }) => ({
  steps: [
    `Тапсырманы қайта оқы: «${p.prompt.slice(0, 80)}». Ондағы негізгі сөзді тауып, сол туралы не білетініңді еске түсір.`,
    p.source ? `Материалдың мына тұсын қайта қара: ${p.source.slice(0, 120)}.` : "Материалдың басты оқиғасы мен кейіпкерлері жазылған бөлімін қайта оқы.",
    p.type === "open" ? "Жауабыңды былай баста: «Менің ойымша, ... себебі шығармада ...». Сосын бір дәлел келтір." : "Нұсқаларды бір-бірлеп материалмен салыстыр: мәтінде жоқ деректі айтатын нұсқаны алып таста.",
  ],
});

/** Demo figures: a word right after «сияқты/секілді/тәрізді» is a simile, an adjective before a noun stays unclaimed. */
export function mockFigures(text: string) {
  const items: { quote: string; device: "теңеу" | "кейіптеу"; why: string }[] = [];
  for (const m of text.matchAll(/(\S+\s+(?:сияқты|секілді|тәрізді|сынды))/giu)) items.push({ quote: m[1], device: "теңеу", why: "Бір затты екіншісіне ұқсатып тұр: бұл — теңеу." });
  for (const m of text.matchAll(/((?:жел|күн|ай|тау|өзен|дала|орман)\S*\s+(?:жылады|күлді|сөйледі|ыңылдады|ән салды|мұңайды)\S*)/giu)) items.push({ quote: m[1], device: "кейіптеу", why: "Табиғат адамша әрекет етеді: бұл — кейіптеу." });
  return { items: items.slice(0, 6), advice: items.length ? "Тағы бір сөйлемге түс не дыбыс беретін эпитет қос: оқырман көріністі көзімен көрсін." : "Бір сөйлемде затты басқа нәрсеге «сияқты» сөзімен ұқсатып көр: теңеу мәтінді жандандырады." };
}

export const mockDiary = (p: { name: string; work: string }) => ({
  matches: [`${p.name} бейнесі «${p.work}» шығармасындағы мінезіне жақын жазылған.`],
  conflicts: [],
  advice: `${p.name} өз заманында қолданатын сөздерді қос: бүгінгі сленг кейіпкердің даусын бұзады.`,
});

/** Demo evidence: the summary sentence that shares the most words with the claim. */
export function mockEvidence(p: { summary: string; claim: string }) {
  const words = new Set(p.claim.toLowerCase().match(/[\p{L}]{4,}/gu)?.map((w) => w.slice(0, 5)) ?? []);
  const best = p.summary
    .split(/(?<=[.!?])\s+/)
    .map((s) => ({ s: s.trim(), n: (s.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []).filter((w) => words.has(w.slice(0, 5))).length }))
    .sort((a, b) => b.n - a.n)[0];
  const found = best && best.n > 0;
  return {
    verdict: found ? ("partly" as const) : ("unsupported" as const),
    evidence: found ? [{ quote: best.s, why: "Бұл сөйлем тұжырымыңдағы ойға тікелей қатысты." }] : [],
    counter: ["Кейіпкердің бұл әрекетін басқа себеппен де түсіндіруге бола ма? Соған жауап бер."],
    next: "Кітаптан кейіпкердің өз сөзін тауып, тырнақшамен келтір: дәйексөз дәлелді күшейтеді.",
  };
}

/** Demo weekly tip: aims at what the student called hard, else at the weak skill. */
export function mockReflect(p: { liked: string; hard: string; weak: string }) {
  const h = `${p.hard} ${p.weak}`.toLowerCase();
  const task = /өлең|буын|ұйқас/.test(h)
    ? "Өлең өлшегіште Абайдың бір шумағының буынын санап, ұйқасын анықта."
    : /кейіпкер|байланыс/.test(h)
      ? "Кейіпкер картасында бір шығарманың барлық байланысын тап."
      : /жаз|ой|эссе/.test(h)
        ? "Шеберханадағы «Дәлел ізде» құралында бір тұжырымыңа дәлел тауып көр."
        : "Бәйгеден бір рет өтіп, қате кеткен сұрақтың жауабын кітаптан тексер.";
  return { praise: `«${p.liked.slice(0, 60)}» деп жазғаның — ойланып оқығаныңның белгісі.`, task, why: "Қиын тұсқа аз-аздан, бірақ тұрақты оралсаң, ол жеңілдейді." };
}

/** Demo descriptors: the criterion split at commas and «және», points shared out to add up. */
export function mockRubric(p: { criterion: string; points: number }) {
  const parts = p.criterion.split(/,|;|\sжәне\s/).map((x) => x.trim()).filter((x) => x.length > 2).slice(0, Math.min(5, p.points));
  const list = parts.length ? parts : [p.criterion];
  return { descriptors: list.map((text, i) => ({ text, points: Math.floor(p.points / list.length) + (i < p.points % list.length ? 1 : 0) })) };
}

/** Demo grouping: long answers (with a reason) in one group, short ones in another. */
export function mockClusters(p: { max: number; answers: string[] }) {
  const long = p.answers.map((a, i) => [a, i] as const).filter(([a]) => /себебі|өйткені|сондықтан|дәлел/i.test(a) || a.length > 120).map(([, i]) => i);
  const short = p.answers.map((_, i) => i).filter((i) => !long.includes(i));
  return {
    groups: [
      long.length && { label: "Ойын дәлелмен ашқан", members: long, comment: "Ойың анық, дәлелің бар. Енді шығармадан нақты бір мысал қоссаң, жауап толық болады.", score: p.max },
      short.length && { label: "Жауап қысқа, дәлел жоқ", members: short, comment: "Негізгі ойды дұрыс бастадың, бірақ дәлел жетпейді. «Себебі...» деп шығармадан мысал келтір.", score: Math.max(0, Math.ceil(p.max / 2)) },
    ].filter(Boolean) as { label: string; members: number[]; comment: string; score: number }[],
  };
}

export function mockReview(tasks: { prompt: string; type: string; options: string[] }[]) {
  const items = tasks.flatMap((t, i) => [
    ...(t.prompt.length < 25 ? [{ task: i + 1, level: "warn" as const, issue: "Сұрақ тым қысқа: оқушы не күтілетінін түсінбеуі мүмкін.", fix: "Сұраққа шарт қос: «Мәтінге сүйеніп, бір мысалмен түсіндір»." }] : []),
    ...(new Set(t.options).size < t.options.length ? [{ task: i + 1, level: "error" as const, issue: "Нұсқалар қайталанады.", fix: "Қайталанған нұсқаны басқа сенімді қате нұсқамен ауыстырыңыз." }] : []),
  ]);
  return { verdict: items.length ? "Жинақ жалпы дұрыс, бірақ бірнеше тапсырманы нақтылау керек." : "Жинақта елеулі қате табылмады: кілттер материалға сай.", items };
}

export const mockLetters = (rows: { skills: { label: string; pct: number }[]; done: number }[]) => ({
  letters: rows.map((r) => {
    const best = [...r.skills].sort((a, b) => b.pct - a.pct)[0];
    const weak = [...r.skills].sort((a, b) => a.pct - b.pct)[0];
    return best
      ? `Осы тоқсанда «${best.label.toLowerCase()}» дағдың жақсы дамыды. ${weak && weak !== best ? `«${weak.label.toLowerCase()}» бойынша әлі өсуге орын бар.` : ""} Келесі тоқсанда аптасына бір шығармашылық жұмыс жазып көр: ойыңды еркін жеткізуге көмектеседі.`
      : `Осы тоқсанда жұмыстарың аз болды, сондықтан пікір жазуға дерек жетпеді. Келесі тоқсанда аптасына кемінде бір тапсырма орындап көр: мен сенің өсуіңді көргім келеді.`;
  }),
});
