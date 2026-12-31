import assert from "node:assert/strict";
import test from "node:test";
import { homeMatchAction, selectHomeMatches } from "./home-match";

const now = new Date("2026-12-31T09:00:00-03:00");

function match(id: string, status: string, startsAt = "2026-12-31T08:30:00-03:00") {
  return { id, status, startsAt };
}

test("prioriza ao vivo, bate e presença de hoje sem alterar a lista original", () => {
  const live = match("a", "LIVE");
  const picking = match("b", "PICKING");
  const attendance = match("c", "ATTENDANCE");
  const next = match("d", "DRAFT", "2026-12-31T10:00:00-03:00");
  const last = match("e", "FINISHED");
  const matches = Object.freeze([next, attendance, picking, live, last]);
  assert.deepEqual(selectHomeMatches(matches, now), { featured: live, score: live });
  assert.equal(selectHomeMatches([attendance, picking, next], now).featured, picking);
  assert.deepEqual(selectHomeMatches([next, attendance, last], now), {
    featured: attendance,
    score: last,
  });
});

test("desempata partidas em andamento pela proximidade do horário, depois pelo id", () => {
  const first = match("a", "LIVE");
  const other = match("b", "LIVE");
  const earlier = match("c", "LIVE", "2026-12-31T06:00:00-03:00");
  assert.equal(selectHomeMatches([earlier, other, first], now).featured, first);
});

test("usa a próxima data disponível e o resultado mais recente, nunca um resultado futuro", () => {
  const next = match("a", "DRAFT", "2027-01-02T09:00:00-03:00");
  const last = match("b", "FINALIZED");
  const matches = [
    match("c", "ATTENDANCE", "2027-01-09T08:00:00-03:00"),
    match("d", "FINISHED", "2027-01-01T08:00:00-03:00"),
    match("e", "LIVE", "2026-12-30T08:00:00-03:00"),
    match("f", "CANCELLED", "2026-12-31T10:00:00-03:00"),
    match("g", "FINISHED", "2026-12-28T08:00:00-03:00"),
    next,
    last,
  ];
  assert.deepEqual(selectHomeMatches(matches, now), { featured: next, score: last });
});

test("troca o dia à meia-noite da Bahia, não à meia-noite UTC", () => {
  const late = match("a", "LIVE", "2027-01-01T01:00:00Z");
  assert.equal(selectHomeMatches([late], new Date("2027-01-01T02:59:59Z")).featured, late);
  assert.equal(selectHomeMatches([late], new Date("2027-01-01T03:00:00Z")).featured, null);
});

test("não inventa jogo ou resultado quando a agenda está vazia ou desatualizada", () => {
  const empty = { featured: null, score: null };
  assert.deepEqual(selectHomeMatches([], now), empty);
  assert.deepEqual(selectHomeMatches([match("a", "DRAFT"), match("b", "CANCELLED")], now), empty);
});

test("somente a diretoria vê a ação de gerenciar presença", () => {
  const attendance = match("a", "ATTENDANCE");
  assert.deepEqual(homeMatchAction(attendance, false), {
    href: "/partidas/a/presenca",
    label: "Ver lista de presença",
  });
  assert.deepEqual(homeMatchAction(attendance, true), {
    href: "/partidas/a/presenca",
    label: "Gerenciar presença",
  });
  assert.equal(homeMatchAction(match("b", "DRAFT"), false).href, "/partidas/b");
  assert.equal(homeMatchAction(match("c", "PICKING"), false).href, "/partidas/c/escalacao");
  for (const status of ["LIVE", "FINALIZED", "FINISHED"]) {
    assert.equal(homeMatchAction(match("d", status), false).href, "/partidas/d/jogo");
  }
});
