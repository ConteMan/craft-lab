import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowUpRight, Check, Circle, Pause, Play, RotateCcw } from 'lucide-react';
import type { SpecimenProps } from '@craft-lab/types';

const focusMinutes = 25;
const duration = focusMinutes * 60;
const tasks = ['Outline the next draft', 'Review yesterday’s notes', 'Send the weekly update'];
const days = [
  { label: 'Mon', minutes: 35 }, { label: 'Tue', minutes: 50 }, { label: 'Wed', minutes: 20 },
  { label: 'Thu', minutes: 65 }, { label: 'Fri', minutes: 45 }, { label: 'Sat', minutes: 15 },
  { label: 'Sun', minutes: 0 },
];
const palette = {
  light: { page: '#F1F3EC', surface: '#FCFDF8', text: '#192521', muted: '#53625A', edge: '#DCE3D8', accent: '#245448', accentText: '#FFFFFF', wash: '#E3EFE6' },
  dark: { page: '#141D1A', surface: '#1D2A25', text: '#EBF2E9', muted: '#AEC1B6', edge: '#364940', accent: '#A7D9BF', accentText: '#152920', wash: '#2D463B' },
};
const interactive = 'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pulse-accent)]';
const panel = 'min-w-0 rounded-[var(--pulse-radius)] border border-[var(--pulse-edge)] bg-[var(--pulse-surface)] p-[var(--pulse-pad)]';

function tokenPixels(value: number | string | undefined, fallback: number) {
  const numeric = Number.parseFloat(String(value));
  return `${Number.isFinite(numeric) ? Math.max(0, numeric) : fallback}px`;
}

export default function Pulse({ view, theme, tokens }: SpecimenProps) {
  const [activeView, setActiveView] = useState(view);
  const [remaining, setRemaining] = useState(duration);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [sessions, setSessions] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const [selectedDay, setSelectedDay] = useState('Thu');

  useEffect(() => setActiveView(view), [view]);

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) {
        window.clearInterval(timer);
        setDeadline(null);
        setSessions((count) => count + 1);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const colors = palette[theme];
  const styles = {
    '--pulse-page': colors.page, '--pulse-surface': colors.surface, '--pulse-text': colors.text,
    '--pulse-muted': colors.muted, '--pulse-edge': colors.edge, '--pulse-accent': colors.accent,
    '--pulse-accent-text': colors.accentText, '--pulse-wash': colors.wash,
    '--pulse-radius': tokenPixels(tokens.radius, 18), '--pulse-pad': tokenPixels(tokens.density, 20),
  } as CSSProperties;
  const time = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  const weekly = days.map((day) => day.label === 'Sun' ? { ...day, minutes: sessions * focusMinutes } : day);
  const weekTotal = weekly.reduce((total, day) => total + day.minutes, 0);
  const selectedMinutes = weekly.find((day) => day.label === selectedDay)?.minutes ?? 0;
  const maxMinutes = Math.max(...weekly.map(({ minutes }) => minutes));

  function toggleTimer() {
    if (deadline !== null) {
      setRemaining(Math.max(1, Math.ceil((deadline - Date.now()) / 1000)));
      setDeadline(null);
      return;
    }
    const seconds = remaining || duration;
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
  }

  return (
    <div style={styles} className="@container min-h-full bg-[var(--pulse-page)] text-[var(--pulse-text)] antialiased">
      <div className="mx-auto max-w-4xl px-5 pb-7 @min-[620px]:px-8">
        <header className="flex h-15 items-center justify-between gap-2 border-b border-[var(--pulse-edge)]">
          <span className="inline-flex items-center gap-1.5 text-lg font-semibold tracking-tight">
            <Activity size={18} strokeWidth={2.25} aria-hidden="true" className="text-[var(--pulse-accent)]" /> Pulse
          </span>
          <nav aria-label="Pulse views" className="flex items-center gap-1 text-xs font-medium">
            {(['today', 'analytics'] as const).map((tab) => <button key={tab} type="button" aria-pressed={activeView === tab}
              onClick={() => setActiveView(tab)} className={`${interactive} rounded-full px-3 py-1.5 capitalize text-[var(--pulse-muted)] hover:bg-[var(--pulse-wash)] aria-pressed:bg-[var(--pulse-wash)] aria-pressed:text-[var(--pulse-accent)]`}>
              {tab}
            </button>)}
          </nav>
        </header>

        {activeView === 'analytics' ? <>
          <div className="mb-5 mt-6 @min-[620px]:mt-8">
            <h2 className="text-3xl font-semibold tracking-tight">Your focus in review.</h2>
            <p className="mt-1.5 text-sm text-[var(--pulse-muted)]">Minutes spent in focus sessions this week.</p>
          </div>
          <section className={panel} data-callout="analytics-chart" aria-label="Focus minutes by day">
            <div className="flex items-baseline justify-between gap-3 border-b border-[var(--pulse-edge)] pb-4">
              <div><p className="text-xs text-[var(--pulse-muted)]">Week total</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weekTotal} min</p></div>
              <p aria-live="polite" className="text-sm tabular-nums text-[var(--pulse-muted)]">{selectedDay} · {selectedMinutes} min</p>
            </div>
            <div className="grid grid-cols-7 gap-1 pt-4 @min-[620px]:gap-3">
              {weekly.map(({ label, minutes }) => <button key={label} type="button" aria-label={`${label}, ${minutes} minutes`}
                aria-pressed={selectedDay === label} onClick={() => setSelectedDay(label)}
                className={`${interactive} grid min-w-0 justify-items-center gap-2 rounded-lg px-1 py-1 text-xs text-[var(--pulse-muted)] hover:bg-[var(--pulse-page)]`}>
                <span className="flex h-24 w-full max-w-12 items-end">
                  <span style={{ height: `${Math.max(4, minutes / maxMinutes * 100)}%` }}
                    className={`w-full rounded-t-md ${selectedDay === label ? 'bg-[var(--pulse-accent)]' : 'bg-[var(--pulse-wash)]'}`} />
                </span>
                {label}
              </button>)}
            </div>
          </section>
        </> : <>
          <div className="mb-5 mt-6 @min-[620px]:mt-8" data-callout="today-heading">
            <h2 className="text-3xl font-semibold tracking-tight">Make time for focus.</h2>
            <p className="mt-1.5 text-sm text-[var(--pulse-muted)]">Choose one thing and give it your full attention.</p>
          </div>
          <div className="grid gap-3 @min-[620px]:grid-cols-[1.2fr_1fr] @min-[620px]:gap-4">
            <section className={`${panel} flex flex-col items-start`} data-callout="focus-timer">
              <h3 className="text-sm font-medium">Focus timer</h3>
              <p aria-label="Time remaining" className="my-3 font-mono text-5xl leading-none tracking-tight tabular-nums">{time}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button type="button" onClick={toggleTimer} className={`${interactive} inline-flex min-h-9 items-center gap-2 rounded-full bg-[var(--pulse-accent)] px-3.5 text-xs font-semibold text-[var(--pulse-accent-text)] hover:opacity-85`}>
                  {deadline !== null ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                  {deadline !== null ? 'Pause' : remaining < duration && remaining > 0 ? 'Resume' : 'Start focus'}
                </button>
                <button type="button" aria-label="Reset timer" onClick={() => { setDeadline(null); setRemaining(duration); }}
                  className={`${interactive} grid size-9 place-items-center rounded-full border border-[var(--pulse-edge)] text-[var(--pulse-muted)] hover:bg-[var(--pulse-wash)]`}>
                  <RotateCcw size={14} aria-hidden="true" />
                </button>
              </div>
            </section>
            <section className={panel} data-callout="focus-list">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Focus list</h3>
                <span className="font-mono text-xs tabular-nums text-[var(--pulse-muted)]">{checked.length}/{tasks.length}</span>
              </div>
              <ul className="mt-2 divide-y divide-[var(--pulse-edge)]">
                {tasks.map((task, index) => {
                  const done = checked.includes(index);
                  return <li key={task}>
                    <button type="button" aria-pressed={done} onClick={() => setChecked((current) => done ? current.filter((item) => item !== index) : [...current, index])}
                      className={`${interactive} flex min-h-8 w-full items-center gap-2 rounded text-left text-xs hover:text-[var(--pulse-accent)]`}>
                      {done ? <Check size={14} aria-hidden="true" className="shrink-0 text-[var(--pulse-accent)]" /> : <Circle size={13} aria-hidden="true" className="shrink-0 text-[var(--pulse-muted)]" />}
                      <span className={done ? 'text-[var(--pulse-muted)] line-through' : ''}>{task}</span>
                    </button>
                  </li>;
                })}
              </ul>
            </section>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 px-1 text-xs text-[var(--pulse-muted)]">
            <span>{sessions} {sessions === 1 ? 'session' : 'sessions'} today</span>
            <button type="button" onClick={() => setActiveView('analytics')} className={`${interactive} inline-flex items-center gap-1 rounded font-medium text-[var(--pulse-accent)] hover:underline`}>
              Weekly review <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>
        </>}
      </div>
    </div>
  );
}
