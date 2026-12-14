import { books } from './canon.ts';
import { addDays } from './dates.ts';

export const durations = [30, 90, 180, 365] as const;
export type Duration = typeof durations[number];
export type Chapter = { code: string; number: number; label: string };
export type Entry = { day: number; date: string; chapters: Chapter[] };
export type ReadingPlan = { start: string; done: Record<number, string> };
export type ReadingState = { plans: Partial<Record<Duration, ReadingPlan>>; notes: Record<string, string> };

export const allChapters: Chapter[] = books.flatMap(book =>
  Array.from({ length: book.chapters }, (_, index) => ({
    code: book.code + ':' + (index + 1), number: index + 1, label: book.name + ' ' + (index + 1),
  })),
);

export function makePlan(duration: Duration, start: string): Entry[] {
  return Array.from({ length: duration }, (_, index) => ({
    day: index + 1,
    date: addDays(start, index),
    chapters: allChapters.slice(
      Math.floor(index * allChapters.length / duration),
      Math.floor((index + 1) * allChapters.length / duration),
    ),
  }));
}

/** Find the next incomplete day in the chronological plan returned by makePlan. */
export function nextPendingDate(plan: Entry[], done: ReadingPlan['done'], after: string): string | null {
  return plan.find(entry => entry.date > after && !done[entry.day])?.date ?? null;
}

/** Find chapters with saved notes in the order and dates of the current plan. */
export function annotatedChapters(plan: Entry[], notes: ReadingState['notes']) {
  return plan.flatMap(({ date, chapters }) => chapters
    .filter(({ code }) => Boolean(notes[code]?.trim()))
    .map(({ code, label }) => ({ code, label, date })));
}

export function summarize(plan: Entry[], done: ReadingPlan['done'], today: string) {
  const completed = plan.filter(entry => Boolean(done[entry.day]));
  const chapters = completed.reduce((sum, entry) => sum + entry.chapters.length, 0);
  const total = plan.reduce((sum, entry) => sum + entry.chapters.length, 0);
  let overdue = 0;
  let oldestOverdueDate: string | null = null;
  for (const entry of plan) {
    if (entry.date >= today || done[entry.day]) continue;
    overdue++;
    if (oldestOverdueDate === null || entry.date < oldestOverdueDate) {
      oldestOverdueDate = entry.date;
    }
  }
  return {
    completed: completed.length,
    chaptersRead: chapters,
    totalChapters: total,
    percent: total === 0 ? 0 : chapters === total ? 100 : Math.min(99, Math.round(100 * chapters / total)),
    remaining: plan.length - completed.length,
    overdue,
    oldestOverdueDate,
    history: completed.sort((a, b) => done[b.day].localeCompare(done[a.day]) || b.day - a.day),
  };
}

/** Filter by completion month and optionally show the oldest completions first. */
export function historyForMonth(history: Entry[], done: ReadingPlan['done'], month = '', order: 'newest' | 'oldest' = 'newest') {
  const completionMonth = (entry: Entry) => done[entry.day].slice(0, 7);
  const months = [...new Set(history.map(completionMonth))];
  const activeMonth = months.includes(month) ? month : '';
  const rows = activeMonth ? history.filter(entry => completionMonth(entry) === activeMonth) : history;
  return { activeMonth, months, rows: order === 'oldest' ? [...rows].reverse() : rows };
}
