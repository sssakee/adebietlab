// «Шеберлік жолы»: three paths of three steps. A step opens only after the one before it is done,
// so a new tool appears as a reward, not as a long list on the first day. Pure rules, tested.

export type Progress = {
  olen: boolean; olenRight: boolean; memorized: boolean;
  map: boolean; mapFull: boolean; letter: boolean;
  zheli: boolean; zheliFull: boolean; ending: boolean;
};

export type Step = { title: string; text: string; href: string; done: boolean; open: boolean };
export type Path = { name: string; steps: Step[] };

const path = (name: string, steps: Omit<Step, "open">[]): Path => ({
  name,
  steps: steps.map((s, i) => ({ ...s, open: i === 0 || steps[i - 1].done })),
});

export function masteryPaths(p: Progress, slugs: { poem: string; map: string; zheli: string }): Path[] {
  return [
    path("Өлең өлшеу", [
      { title: "I. Буынды сана", text: "Бір шумақтың буынын санап, өлшемін тап", href: `/oqushy/zertkhana/olen/${slugs.poem}`, done: p.olen },
      { title: "II. Ұйқасты тап", text: "Өлшемі мен ұйқасын екеуін де дұрыс анықта", href: `/oqushy/zertkhana/olen/${slugs.poem}`, done: p.olenRight },
      { title: "III. Жатқа айт", text: "Өлеңді жаттау режимінде соңғы деңгейге дейін жеткіз", href: "/oqushy/zhattau", done: p.memorized },
    ]),
    path("Кейіпкер әлемі", [
      { title: "I. Байланыс сыз", text: "Кейіпкер картасында алғашқы байланысты тап", href: `/oqushy/zertkhana/karta/${slugs.map}`, done: p.map },
      { title: "II. Картаны толтыр", text: "Бір шығарманың барлық байланысын тап", href: `/oqushy/zertkhana/karta/${slugs.map}`, done: p.mapFull },
      { title: "III. Кейіпкерге хат", text: "Шығармашылық зертханада кейіпкерге хат жаз", href: `/oqushy/shygarmashylyq/${slugs.map}`, done: p.letter },
    ]),
    path("Оқиға желісі", [
      { title: "I. Ретке қой", text: "Жырдың оқиғаларын ретімен орналастыр", href: `/oqushy/zertkhana/zheli/${slugs.zheli}`, done: p.zheli },
      { title: "II. Сюжет элементі", text: "Ретін де, сюжет элементін де қатесіз тап", href: `/oqushy/zertkhana/zheli/${slugs.zheli}`, done: p.zheliFull },
      { title: "III. Соңын өзгерт", text: "Шығарманың басқа соңын өзің жаз", href: `/oqushy/shygarmashylyq/${slugs.zheli}`, done: p.ending },
    ]),
  ];
}
