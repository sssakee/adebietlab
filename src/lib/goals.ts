// «Неге оқимын?»: the student's own reason to read. It changes one weekly mission and what the AI's
// weekly tip aims at; nothing else is locked behind it.
export const GOALS = {
  ubt: { label: "ҰБТ-ға дайындалу", short: "ҰБТ", focus: "ҰБТ-ға дайындалып жүр: мазмұнды білу, автор мен шығарманы, әдеби терминдерді жылдам тану керек" },
  poet: { label: "Өзім жазғым келеді", short: "Жазушы", focus: "өзі жазғысы келеді: көркемдегіш құралдар, кейіпкердің даусы, өз мәтінін жетілдіру қызықтырады" },
  fun: { label: "Қызық үшін оқимын", short: "Қызық үшін", focus: "қызық үшін оқиды: жұмбақ, ойын, жаңа шығарма ашу ұнайды" },
} as const;
export type Goal = keyof typeof GOALS;
export const isGoal = (v: unknown): v is Goal => typeof v === "string" && v in GOALS;
