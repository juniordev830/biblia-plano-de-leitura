import { test } from 'node:test';
import assert from 'node:assert/strict';
import { books } from '../src/canon.ts';
import { addDays, monthDays, monthOffset, parseCalendarDay } from '../src/dates.ts';
import { allChapters, annotatedChapters, durations, historyForMonth, makePlan, nextPendingDate, summarize } from '../src/plan.ts';

test('catálogo cobre os 66 livros e 1189 capítulos', () => {
  assert.equal(books.length, 66);
  assert.equal(books.filter(book => book.testament === 'AT').length, 39);
  assert.equal(allChapters.length, 1189);
  assert.equal(allChapters.at(-1)?.label, 'Apocalipse 22');
});

for (const duration of durations) {
  test('plano de ' + duration + ' dias é equilibrado, ordenado e sem repetições', () => {
    const entries = makePlan(duration, '2028-02-28');
    assert.equal(entries.length, duration);
    assert.equal(entries[1].date, '2028-02-29');
    assert.deepEqual(entries.flatMap(entry => entry.chapters), allChapters);
    const workloads = entries.map(entry => entry.chapters.length);
    assert.ok(Math.max(...workloads) - Math.min(...workloads) <= 1);
  });
}

test('progresso e atraso respeitam a data e ignoram dias não pertencentes ao plano', () => {
  const entries = makePlan(30, '2026-03-01');
  const stats = summarize(entries, { 1: '2026-03-02', 3: '2026-03-04', 99: '2026-03-01' }, '2026-03-04');
  assert.equal(stats.completed, 2);
  assert.equal(stats.overdue, 1);
  assert.equal(stats.remaining, 28);
  assert.equal(stats.percent, 7);
  assert.deepEqual(stats.history.map(entry => entry.day), [3, 1]);
});

test('calendário respeita fevereiro bissexto e mudança de ano', () => {
  assert.equal(monthDays('2028-02').length, 29);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(monthOffset('2026-12', 1), '2027-01');
  assert.equal(monthOffset('2027-01', -1), '2026-12');
});

test('datas do plano são civis mesmo se o fuso pulou um dia local', t => {
  const previous = process.env.TZ;
  process.env.TZ = 'Pacific/Apia';
  t.after(() => {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  });
  assert.deepEqual(makePlan(30, '2011-12-29').slice(0, 3).map(entry => entry.date), [
    '2011-12-29', '2011-12-30', '2011-12-31',
  ]);
  assert.equal(parseCalendarDay('2011-12-30').getUTCDay(), 5);
});

test('100% só é exibido depois de concluir todos os capítulos', () => {
  const entries = makePlan(365, '2026-01-01');
  const last = entries.at(-1)!;
  const done = Object.fromEntries(entries.slice(0, -1).map(entry => [entry.day, '2026-12-31']));
  const pending = summarize(entries, done, '2026-12-31');
  assert.equal(pending.percent, 99);
  assert.equal(pending.remaining, 1);
  assert.equal(pending.chaptersRead, allChapters.length - last.chapters.length);
  assert.equal(pending.totalChapters, allChapters.length);
  assert.equal(summarize(entries, { ...done, [last.day]: '2026-12-31' }, '2026-12-31').percent, 100);
  assert.equal(summarize([], {}, '2026-12-31').percent, 0);
});

test('resumo identifica a data pendente em atraso mais antiga sem incluir hoje', () => {
  const entries = [
    { day: 5, date: '2026-12-05', chapters: [] },
    { day: 3, date: '2026-12-03', chapters: [] },
    { day: 1, date: '2026-12-01', chapters: [] },
    { day: 2, date: '2026-12-02', chapters: [] },
    { day: 4, date: '2026-12-04', chapters: [] },
  ];
  const observed = summarize(entries, { 1: '2026-12-01' }, '2026-12-04');
  assert.equal(observed.overdue, 2);
  assert.equal(observed.oldestOverdueDate, '2026-12-02');
  assert.equal(summarize(entries, {
    1: '2026-12-01', 2: '2026-12-02', 3: '2026-12-03',
  }, '2026-12-04').oldestOverdueDate, null);
  assert.equal(summarize([], {}, '2026-12-04').oldestOverdueDate, null);
});

test('próxima leitura procura somente dias pendentes depois do selecionado', () => {
  const plan = makePlan(30, '2026-12-01');
  const done = {2: '2026-12-02', 4: '2026-12-04'};
  assert.equal(nextPendingDate(plan, done, '2026-12-01'), '2026-12-03');
  assert.equal(nextPendingDate(plan, done, '2026-12-03'), '2026-12-05');
  assert.equal(nextPendingDate(plan, done, '2026-12-30'), null);
});

test('atalhos de anotação seguem a ordem do plano e apontam para o capítulo exato', () => {
  const plan = makePlan(365, '2026-12-01');
  const last = plan.at(-1)!;
  assert.deepEqual(annotatedChapters(plan, {
    'AP:22': 'Esperança',
    'GN:2': 'Criação',
    'GN:1': '   ',
    'desconhecido': 'Ignorar',
  }), [
    { code: 'GN:2', label: 'Gênesis 2', date: plan[0].date },
    { code: 'AP:22', label: 'Apocalipse 22', date: last.date },
  ]);
  assert.deepEqual(annotatedChapters(plan, {}), []);
});

test('atalhos recalculam a data ao mudar o prazo ou reagendar um plano', () => {
  const notes = { 'AP:22': 'Estudo' };
  assert.equal(annotatedChapters(makePlan(30, '2026-12-01'), notes)[0].date, '2026-12-30');
  assert.equal(annotatedChapters(makePlan(30, '2027-01-01'), notes)[0].date, '2027-01-30');
  assert.equal(annotatedChapters(makePlan(90, '2027-01-01'), notes)[0].date, '2027-03-31');
});

test('filtra histórico pelo mês em que a leitura foi feita, não pela data do plano', () => {
  const plan = makePlan(30, '2026-01-01');
  const done = { 1: '2026-02-01', 2: '2026-01-31', 3: '2026-02-01' };
  const { history } = summarize(plan, done, '2026-02-02');
  const all = historyForMonth(history, done);
  assert.deepEqual(all.months, ['2026-02', '2026-01']);
  assert.deepEqual(all.rows.map(entry => entry.day), [3, 1, 2]);
  const feb = historyForMonth(history, done, '2026-02');
  assert.equal(feb.activeMonth, '2026-02');
  assert.deepEqual(feb.rows.map(entry => entry.day), [3, 1]);
  const unavailable = historyForMonth(history, done, '2026-03');
  assert.equal(unavailable.activeMonth, '');
  assert.deepEqual(unavailable.rows, all.rows);
  assert.deepEqual(historyForMonth([], {}, '2026-02'), { activeMonth: '', months: [], rows: [] });
  assert.deepEqual(done, { 1: '2026-02-01', 2: '2026-01-31', 3: '2026-02-01' });
});

test('histórico permite ver as conclusões mais antigas primeiro sem alterar o original', () => {
  const plan = makePlan(30, '2026-11-01');
  const done = { 1: '2026-11-04', 2: '2026-11-03', 3: '2026-11-03', 4: '2026-12-02' };
  const history = summarize(plan, done, '2026-12-02').history;
  assert.deepEqual(historyForMonth(history, done, '2026-11', 'oldest').rows.map(row => row.day), [2, 3, 1]);
  assert.deepEqual(historyForMonth(history, done).rows.map(row => row.day), [4, 1, 3, 2]);
});
