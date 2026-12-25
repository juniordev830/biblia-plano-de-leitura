import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { createBackupReader, parseLocalState, serializeBackup } from './backup.ts';
import { dateKey, monthDays, monthOffset, parseCalendarDay } from './dates.ts';
import { annotatedChapters, durations, historyForMonth, makePlan, nextPendingDate, summarize } from './plan.ts';
import type { Duration, ReadingPlan, ReadingState } from './plan.ts';
import { useLocalState } from './storage.ts';

const initial: ReadingState = { plans: {}, notes: {} };
const formatDay = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
const formatMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function App() {
  const today = dateKey();
  const [state, setState, error, replaceState] = useLocalState('leitura-v1', initial, parseLocalState);
  const [duration, setDuration] = useState<Duration>(365);
  const [placeholderStart] = useState(today);
  const current = state.plans[duration] ?? { start: placeholderStart, done: {} };
  const plan = useMemo(() => makePlan(duration, current.start), [duration, current.start]);
  const [targetDate, setTargetDate] = useState('');
  const [monthView, setMonthView] = useState('');
  const [noteKey, setNoteKey] = useState('');
  const [noteShortcut, setNoteShortcut] = useState('');
  const [historyMonth, setHistoryMonth] = useState('');
  const [historyOrder, setHistoryOrder] = useState<'newest' | 'oldest'>('newest');
  const [backupFeedback, setBackupFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const [readBackup] = useState(createBackupReader);
  const [restoring, setRestoring] = useState(false);
  const reading = useRef<HTMLElement>(null);
  const byDate = useMemo(() => new Map(plan.map(entry => [entry.date, entry])), [plan]);
  const selected = byDate.get(targetDate) ?? byDate.get(today) ??
    plan.find(entry => !current.done[entry.day]) ?? plan[0];
  const month = monthView || selected.date.slice(0, 7);
  const stats = summarize(plan, current.done, today);
  const history = historyForMonth(stats.history, current.done, historyMonth, historyOrder);
  const noteChapters = useMemo(() => annotatedChapters(plan, state.notes), [plan, state.notes]);
  const selectedShortcut = noteChapters.find(item => item.code === noteShortcut);
  const nextDate = nextPendingDate(plan, current.done, selected.date);
  const chapter = selected.chapters.find(chapter => chapter.code === noteKey) ?? selected.chapters[0];
  const days = monthDays(month);
  const blanks = Array.from({ length: (parseCalendarDay(days[0]).getUTCDay() + 6) % 7 });

  function updatePlan(update: (value: ReadingPlan) => ReadingPlan) {
    setState(previous => ({
      ...previous,
      plans: { ...previous.plans, [duration]: update(previous.plans[duration] ?? current) },
    }));
  }

  function chooseDay(key: string, chapterCode = '') {
    setTargetDate(key);
    setMonthView(key.slice(0, 7));
    setNoteKey(chapterCode);
  }

  function openReadingDay(key: string | null, chapterCode = '') {
    if (key === null) return;
    chooseDay(key, chapterCode);
    requestAnimationFrame(() => reading.current?.focus());
  }

  function toggleReading() {
    if (history.activeMonth && history.rows.length === 1 && history.rows[0].day === selected.day) {
      setHistoryMonth('');
    }
    updatePlan(value => {
      const done = { ...value.done };
      if (done[selected.day]) delete done[selected.day];
      else done[selected.day] = today;
      return { ...value, done };
    });
  }

  function exportData() {
    try {
      const backup = serializeBackup(state);
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'plano-leitura-backup-' + today + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupFeedback({ message: 'Backup preparado para download.', error: false });
    } catch {
      setBackupFeedback({ message: 'Não foi possível exportar os dados atuais.', error: true });
    }
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await readBackup(file, async imported => {
      if (!window.confirm('Restaurar este backup? Os planos e anotações atuais serão substituídos.')) return;
      setRestoring(true);
      try { await replaceState(imported); } finally { setRestoring(false); }
      setDuration(durations.find(value => imported.plans[value]) ?? duration);
      setTargetDate('');
      setMonthView('');
      setNoteKey('');
      setNoteShortcut('');
      setHistoryMonth('');
      setBackupFeedback({ message: 'Backup restaurado. Confira seus planos e anotações.', error: false });
    }, cause => {
      setBackupFeedback({
        message: cause instanceof Error ? cause.message : 'Não foi possível ler o backup.',
        error: true,
      });
    });
  }

  return <div className="stack">
    {error && <p role="alert" className="error">{error}</p>}
    <section className="panel stack" aria-label="Plano e metas">
      <div className="two collapse">
        <label>Prazo
          <select value={duration} onChange={event => {
            setDuration(Number(event.target.value) as Duration);
            setHistoryMonth('');
            setTargetDate('');
            setMonthView('');
          }}>{durations.map(value => <option key={value} value={value}>{value} dias</option>)}</select>
        </label>
        <label>Início do plano
          <input type="date" disabled={restoring} required value={current.start} min="1900-01-01" max="9998-12-31" onChange={event => {
            const start = event.target.value;
            if (!start || !event.target.validity.valid) return;
            updatePlan(value => ({ ...value, start }));
            chooseDay(start);
          }} />
        </label>
      </div>
      <div className="three">
        <div className="stat">Leitura concluída<strong>{stats.percent}%</strong></div>
        <div className="stat">Dias concluídos<strong>{stats.completed}/{plan.length}</strong></div>
        <div className="stat">Dias em atraso<strong>{stats.overdue}</strong></div>
      </div>
      <progress value={stats.percent} max={100} aria-label="Percentual de capítulos lidos"
        aria-valuetext={`${stats.chaptersRead} de ${stats.totalChapters} capítulos lidos (${stats.percent}%)`} />
      <p className="muted">{stats.chaptersRead} de {stats.totalChapters} capítulos lidos.</p>
      <p className="muted">Meta atual de {selected.chapters.length} capítulos no dia {selected.day}. Reagendar mantém as marcações por número de dia.</p>
    </section>
    <section className="panel stack" aria-label="Backup dos dados" id="backup" tabIndex={-1}>
      <div>
        <h2>Backup dos seus estudos</h2>
        <p className="muted">Salve seus planos, leituras concluídas e anotações em um arquivo JSON. Os dados permanecem no seu dispositivo.</p>
      </div>
      <div className="two collapse">
        <button onClick={exportData}>Baixar backup</button>
        <label>Restaurar backup (.json)
          <input type="file" disabled={restoring} accept=".json,application/json" onChange={importData} />
        </label>
      </div>
      {backupFeedback && <p role={backupFeedback.error ? 'alert' : 'status'} className={backupFeedback.error ? 'error' : 'muted'}>{backupFeedback.message}</p>}
    </section>
    <div className="split">
      <section className="panel stack" id="leitura" ref={reading} tabIndex={-1} aria-labelledby="titulo-leitura">
        <div className="row between">
          <h2 id="titulo-leitura">{selected.day}º dia · {formatDay.format(parseCalendarDay(selected.date))}</h2>
          <button className="primary" disabled={restoring} onClick={toggleReading}>{current.done[selected.day] ? 'Desmarcar leitura' : 'Concluir leitura'}</button>
        </div>
        <nav className="row" aria-label="Dias do plano">
          <button disabled={selected.day <= 1}
            onClick={() => openReadingDay(plan[selected.day - 2]?.date ?? null)}>Dia anterior</button>
          <button disabled={selected.day >= plan.length}
            onClick={() => openReadingDay(plan[selected.day]?.date ?? null)}>Dia seguinte</button>
        </nav>
        <ul className="list reading-list">{selected.chapters.map(item => <li className="subtle" key={item.code}>{item.label}</li>)}</ul>
        <label>Capítulo da anotação
          <select value={chapter.code} onChange={event => setNoteKey(event.target.value)}>
            {selected.chapters.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <label>Anotação do capítulo
          <textarea disabled={restoring} maxLength={4000} value={state.notes[chapter.code] ?? ''} onChange={event => {
            const note = event.target.value;
            setState(previous => {
              const notes = { ...previous.notes };
              if (note.trim()) notes[chapter.code] = note;
              else delete notes[chapter.code];
              return { ...previous, notes };
            });
          }} placeholder="O que chamou sua atenção na leitura?" />
        </label>
      </section>
      <aside className="stack">
        <section className="panel">
          <div className="row between">
            <button aria-label="Mês anterior" disabled={month <= '1900-01'} onClick={() => setMonthView(monthOffset(month, -1))}>←</button>
            <h2 className="month-title">{formatMonth.format(parseCalendarDay(month + '-01'))}</h2>
            <button aria-label="Próximo mês" disabled={month >= '9999-12'} onClick={() => setMonthView(monthOffset(month, 1))}>→</button>
          </div>
          <div className="calendar" aria-label="Calendário de leitura">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(day => <small key={day}>{day}</small>)}
            {blanks.map((_, index) => <span key={index} />)}
            {days.map(day => {
              const entry = byDate.get(day);
              const done = entry && current.done[entry.day];
              return <button key={day} disabled={!entry} aria-pressed={day === selected.date}
                aria-label={formatDay.format(parseCalendarDay(day)) + (done ? ', concluído' : '')}
                className={done ? 'done-day' : ''} onClick={() => chooseDay(day)}>
                {Number(day.slice(-2))}{done ? '✓' : ''}
              </button>;
            })}
          </div>
          <div className="row calendar-actions">
            <button disabled={!byDate.has(today)} onClick={() => chooseDay(today)}>Hoje</button>
            <button disabled={selected.date === current.start && month === current.start.slice(0, 7)}
              onClick={() => openReadingDay(current.start)}>Primeiro dia do plano</button>
            <button disabled={stats.oldestOverdueDate === null}
              onClick={() => openReadingDay(stats.oldestOverdueDate)}>Atraso mais antigo</button>
            <button disabled={nextDate === null}
              onClick={() => openReadingDay(nextDate)}>Próxima leitura</button>
          </div>
        </section>
        <section className="panel stack" aria-labelledby="titulo-anotacoes">
          <h2 id="titulo-anotacoes">Anotações salvas</h2>
          {!noteChapters.length ? <p className="muted">Seus capítulos anotados aparecem aqui.</p> :
            <form className="stack" onSubmit={event => {
              event.preventDefault();
              if (selectedShortcut) openReadingDay(selectedShortcut.date, selectedShortcut.code);
            }}>
              <label>Capítulo anotado
                <select value={selectedShortcut?.code ?? ''} onChange={event => setNoteShortcut(event.target.value)}>
                  <option value="">Selecione um capítulo</option>
                  {noteChapters.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
                </select>
              </label>
              <button type="submit" disabled={!selectedShortcut}>Abrir anotação</button>
            </form>
          }
        </section>
        <section className="panel stack" id="historico" tabIndex={-1}>
          <h2>Histórico de leituras</h2>
          {history.months.length > 0 && <label>Mês da conclusão
            <select value={history.activeMonth} onChange={event => setHistoryMonth(event.target.value)}>
              <option value="">Todos os meses</option>
              {history.months.map(value => <option key={value} value={value}>{formatMonth.format(parseCalendarDay(value + '-01'))}</option>)}
            </select>
          </label>}
          {history.months.length > 0 && <label>Ordem das conclusões
            <select value={historyOrder} onChange={event => setHistoryOrder(event.target.value === 'oldest' ? 'oldest' : 'newest')}>
              <option value="newest">Mais recentes primeiro</option>
              <option value="oldest">Mais antigas primeiro</option>
            </select>
          </label>}
          {!history.rows.length && <p className="muted">Os dias concluídos aparecem aqui.</p>}
          <ul className="list">{history.rows.map(entry => <li key={entry.day}>
            <button className="selection" onClick={() => chooseDay(entry.date)}>Dia {entry.day} · lido em {formatDay.format(parseCalendarDay(current.done[entry.day]))}</button>
          </li>)}</ul>
        </section>
      </aside>
    </div>
  </div>;
}
