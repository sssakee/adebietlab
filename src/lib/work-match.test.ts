import { expect, test } from "vitest";
import { namedWork } from "./work-match";

const works = [
  { title: "Қыс", author: "Абай Құнанбайұлы" },
  { title: "Жаз", author: "Абай Құнанбайұлы" },
  { title: "Қозы Көрпеш – Баян сұлу", author: "Халық ауыз әдебиеті" },
];

test("a title that names the work and its author picks it", () => {
  expect(namedWork('Абай "Қыс"', works)?.title).toBe("Қыс");
  expect(namedWork("Абай, «Қыс» өлеңі: кейіптеу", works)?.title).toBe("Қыс");
});
test("a word that only contains the title, or no author, picks nothing", () => {
  expect(namedWork("Абай: қысқа өлеңдер", works)).toBeNull();
  expect(namedWork("Қыс туралы", works)).toBeNull();
  expect(namedWork("", works)).toBeNull();
});
test("two works named at once is not a guess", () => {
  expect(namedWork("Абай «Қыс» және «Жаз»", works)).toBeNull();
});
