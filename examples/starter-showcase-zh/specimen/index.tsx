import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowUpRight, Check, Circle, Pause, Play, RotateCcw } from 'lucide-react';
import type { SpecimenProps } from '@craft-lab/types';

const focusMinutes = 25;
const duration = focusMinutes * 60;
const tasks = ['列出草稿的要点', '回顾昨天的笔记', '整理本周的进度'];
const views = { today: '今日专注', analytics: '每周复盘' };
const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const palette = {
  light: { page: '#F1F3EC', surface: '#FCFDF8', ink: '#192521', muted: '#53625A', edge: '#DCE3D8', accent: '#245448', onAccent: '#FFFFFF', wash: '#E3EFE6' },
  dark: { page: '#141D1A', surface: '#1D2A25', ink: '#EBF2E9', muted: '#AEC1B6', edge: '#364940', accent: '#A7D9BF', onAccent: '#152920', wash: '#2D463B' },
};
const interactive = 'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pulse-accent)]';
const panel = 'min-w-0 rounded-[var(--pulse-radius)] border border-[var(--pulse-edge)] bg-[var(--pulse-surface)] p-[var(--pulse-pad)]';

function pixels(value: string | number | undefined, fallback: number) {
  const numeric = Number.parseFloat(String(value));
  return `${Number.isFinite(numeric) ? Math.max(0, numeric) : fallback}px`;
}

export default function PulseChinese({ view, theme, tokens }: SpecimenProps) {
  const [activeView, setActiveView] = useState(view);
  const [remaining, setRemaining] = useState(duration);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [sessions, setSessions] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [selectedDay, setSelectedDay] = useState(3);

  useEffect(() => setActiveView(view), [view]);

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) {
        window.clearInterval(timer);
        setDeadline(null);
        setSessions((count) => count + 1);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function toggleTimer() {
    if (deadline !== null) {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      setDeadline(null);
      if (seconds === 0) setSessions((count) => count + 1);
      return;
    }
    const seconds = remaining || duration;
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
  }

  const colors = palette[theme];
  const styles = {
    '--pulse-page': colors.page, '--pulse-surface': colors.surface, '--pulse-text': colors.ink,
    '--pulse-muted': colors.muted, '--pulse-edge': colors.edge, '--pulse-accent': colors.accent,
    '--pulse-accent-text': colors.onAccent, '--pulse-wash': colors.wash,
    '--pulse-radius': pixels(tokens.radius, 18), '--pulse-pad': pixels(tokens.density, 20),
  } as CSSProperties;
  const time = [Math.floor(remaining / 60), remaining % 60].map((value) => String(value).padStart(2, '0')).join(':');
  const weeklyMinutes = [35, 50, 20, 65, 45, 15, sessions * focusMinutes];
  const weekTotal = weeklyMinutes.reduce((sum, minutes) => sum + minutes, 0);
  const maxMinutes = Math.max(...weeklyMinutes);

  return <div lang="zh-CN" style={styles} className="@container min-h-full bg-[var(--pulse-page)] text-[var(--pulse-text)] antialiased">
    <div className="mx-auto max-w-4xl px-5 pb-7 @min-[620px]:px-8">
      <header className="flex h-15 items-center justify-between gap-2 border-b border-[var(--pulse-edge)]">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-lg font-semibold tracking-tight">
          <Activity size={18} strokeWidth={2.25} aria-hidden="true" className="text-[var(--pulse-accent)]" /> 轻脉
        </span>
        <nav aria-label="轻脉视图" className="flex items-center gap-1 text-xs font-medium">
          {(['today', 'analytics'] as const).map((tab) => <button key={tab} type="button" aria-pressed={activeView === tab}
            onClick={() => setActiveView(tab)} className={`${interactive} whitespace-nowrap rounded-full px-3 py-1.5 text-[var(--pulse-muted)] hover:bg-[var(--pulse-wash)] aria-pressed:bg-[var(--pulse-wash)] aria-pressed:text-[var(--pulse-accent)]`}>
            {views[tab]}
          </button>)}
        </nav>
      </header>

      {activeView === 'analytics' ? <>
        <div className="mb-5 mt-6 @min-[620px]:mt-8">
          <h2 className="text-3xl font-semibold tracking-tight">回顾这一周</h2>
          <p className="mt-1.5 text-sm text-[var(--pulse-muted)]">看看每天专注了多少分钟。</p>
        </div>
        <section className={panel} data-callout="analytics-chart" aria-label="每日专注分钟数">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--pulse-edge)] pb-4">
            <div><p className="text-xs text-[var(--pulse-muted)]">本周累计</p><p className="mt-1 text-2xl font-semibold tabular-nums">{weekTotal} 分钟</p></div>
            <p aria-live="polite" className="text-sm tabular-nums text-[var(--pulse-muted)]">{days[selectedDay]} · {weeklyMinutes[selectedDay]} 分钟</p>
          </div>
          <div className="grid grid-cols-7 gap-1 pt-4 @min-[620px]:gap-3">
            {days.map((day, index) => {
              const minutes = weeklyMinutes[index];
              const selected = index === selectedDay;
              return <button key={day} type="button" aria-label={`${day}，${minutes} 分钟`} aria-pressed={selected}
                onClick={() => setSelectedDay(index)} className={`${interactive} grid min-w-0 justify-items-center gap-2 rounded-lg py-1 text-xs text-[var(--pulse-muted)] hover:bg-[var(--pulse-page)]`}>
                <span aria-hidden="true" className="flex h-24 w-full max-w-12 items-end px-1">
                  <span style={{ height: `${Math.max(4, minutes / maxMinutes * 100)}%` }}
                    className={`w-full rounded-t-md ${selected ? 'bg-[var(--pulse-accent)]' : 'bg-[var(--pulse-wash)]'}`} />
                </span>
                {day}
              </button>;
            })}
          </div>
        </section>
      </> : <>
        <div className="mb-5 mt-6 @min-[620px]:mt-8" data-callout="today-heading">
          <h2 className="text-3xl font-semibold tracking-tight">给眼前的事留点时间</h2>
          <p className="mt-1.5 text-sm text-[var(--pulse-muted)]">选定一件事，开始一轮专注。</p>
        </div>
        <div className="grid gap-3 @min-[620px]:grid-cols-[1.2fr_1fr] @min-[620px]:gap-4">
          <section className={panel} data-callout="focus-timer">
            <h3 className="text-sm font-medium">专注计时</h3>
            <p role="timer" aria-label="剩余时间" className="my-3 font-mono text-5xl leading-none tracking-tight tabular-nums">{time}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button type="button" onClick={toggleTimer} className={`${interactive} inline-flex min-h-9 items-center gap-2 rounded-full bg-[var(--pulse-accent)] px-3.5 text-xs font-semibold text-[var(--pulse-accent-text)] hover:opacity-85`}>
                {deadline !== null ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                {deadline !== null ? '暂停计时' : remaining < duration && remaining > 0 ? '继续专注' : '开始专注'}
              </button>
              <button type="button" onClick={() => { setDeadline(null); setRemaining(duration); }}
                className={`${interactive} inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--pulse-edge)] px-3 text-xs text-[var(--pulse-muted)] hover:bg-[var(--pulse-wash)]`}>
                <RotateCcw size={13} aria-hidden="true" /> 重置
              </button>
            </div>
          </section>
          <section className={panel} data-callout="focus-list">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium">任务清单</h3>
              <span className="font-mono text-xs tabular-nums text-[var(--pulse-muted)]">{checked.length}/{tasks.length}</span>
            </div>
            <ul className="mt-2 divide-y divide-[var(--pulse-edge)]">
              {tasks.map((task) => {
                const done = checked.includes(task);
                return <li key={task}>
                  <button type="button" aria-pressed={done} onClick={() => setChecked((current) => current.includes(task) ? current.filter((item) => item !== task) : [...current, task])}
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
          <span aria-live="polite">今日已完成 {sessions} 轮</span>
          <button type="button" onClick={() => setActiveView('analytics')} className={`${interactive} inline-flex items-center gap-1 rounded font-medium text-[var(--pulse-accent)] hover:underline`}>
            每周复盘 <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        </div>
      </>}
    </div>
  </div>;
}
