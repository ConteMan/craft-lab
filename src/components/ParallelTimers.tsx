import { useEffect, useState } from 'react';
import type { SpecimenProps } from '../types';

const labels = {
  en: { title: 'Kitchen timers', tasks: ['Pasta', 'Sauce', 'Rest'], queued: 'Ready', running: 'Running', paused: 'Paused', done: 'Done', start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset' },
  'zh-CN': { title: '厨房计时器', tasks: ['意面', '酱汁', '静置'], queued: '就绪', running: '计时中', paused: '已暂停', done: '已完成', start: '开始', pause: '暂停', resume: '继续', reset: '重置' },
};
const durations = [8 * 60, 12 * 60, 5 * 60];
const initialTimers = () => durations.map((remaining) => ({ remaining, deadline: null as number | null }));

export function ParallelTimers({ theme, locale }: SpecimenProps & { locale: keyof typeof labels }) {
  const copy = labels[locale];
  const [timers, setTimers] = useState(initialTimers);
  const active = timers.some(({ deadline }) => deadline !== null);
  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setTimers((items) => items.map((item) => {
        if (item.deadline === null) return item;
        const remaining = Math.max(0, Math.ceil((item.deadline - now) / 1000));
        return { remaining, deadline: remaining ? item.deadline : null };
      }));
    }, 150);
    return () => window.clearInterval(interval);
  }, [active]);

  function change(index: number, reset = false) {
    const now = Date.now();
    setTimers((items) => items.map((item, position) => {
      if (position !== index) return item;
      if (reset) return { remaining: durations[index], deadline: null };
      if (item.deadline !== null) return { remaining: Math.max(0, Math.ceil((item.deadline - now) / 1000)), deadline: null };
      const remaining = item.remaining || durations[index];
      return { remaining, deadline: now + remaining * 1000 };
    }));
  }

  const dark = theme === 'dark';
  const panel = dark ? 'border-neutral-700 bg-neutral-900' : 'border-neutral-300 bg-white';
  return <main className={`@container min-h-screen p-4 font-sans @min-[560px]:px-9 @min-[560px]:py-7 ${dark ? 'bg-neutral-950 text-neutral-100' : 'bg-[#f2f2f0] text-neutral-900'}`}>
    <div className="mx-auto max-w-3xl">
      <header className="mb-7 border-b border-neutral-400/45 pb-4">
        <div className="mb-2 text-sm font-semibold">Parallel</div>
        <h1 className="text-3xl font-semibold tracking-tight">{copy.title}</h1>
      </header>
      <ol className="m-0 grid list-none gap-2.5 p-0">
        {timers.map(({ remaining, deadline }, index) => {
          const running = deadline !== null;
          const paused = !running && remaining > 0 && remaining !== durations[index];
          const state = running ? 'running' : paused ? 'paused' : remaining === 0 ? 'done' : 'queued';
          return <li key={index} data-timer-row={index} data-callout={index === 0 ? 'fixed-timer-row' : undefined}
            className={`grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-3 rounded-xl border p-3 @min-[560px]:grid-cols-[1fr_7rem_9rem] @min-[560px]:px-4 ${panel}`}>
            <div><h2 className="font-medium">{copy.tasks[index]}</h2><p data-timer-state className="mt-0.5 text-xs font-medium">{copy[state]}</p></div>
            <p role="timer" aria-label={copy.tasks[index]} className="font-mono text-[1.65rem] leading-none tracking-tight tabular-nums">
              {String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}
            </p>
            <div className="col-span-2 flex justify-end gap-1.5 @min-[560px]:col-auto">
              <button type="button" data-timer-action onClick={() => change(index)} className="min-w-[4.5rem] rounded-md bg-[#233a30] px-2.5 py-2 text-sm font-medium text-white hover:bg-[#385447]">
                {running ? copy.pause : paused ? copy.resume : copy.start}
              </button>
              <button type="button" onClick={() => change(index, true)} className="rounded-md border border-neutral-400/60 px-2 py-2 text-sm hover:bg-neutral-400/20">{copy.reset}</button>
            </div>
          </li>;
        })}
      </ol>
    </div>
  </main>;
}
