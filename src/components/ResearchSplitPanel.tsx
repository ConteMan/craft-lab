import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../lib/i18n';
import './research.css';

const widthKey = 'craft-lab:research-panel-width:v1';
const clamp = (value: number) => Math.max(380, Math.min(720, value));

export function ResearchSplitPanel({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  const [width, setWidth] = useState(() => {
    try { return clamp(Number(localStorage.getItem(widthKey)) || 480); } catch { return 480; }
  });
  const start = useRef<{ x: number; width: number }>(null);
  useEffect(() => { try { localStorage.setItem(widthKey, String(width)); } catch {} }, [width]);
  return <aside data-research-panel data-floating-ui="true" className="research-split" style={{ width }}>
    <div role="separator" aria-orientation="vertical" aria-label={locale === 'en' ? 'Resize reading pane' : '调整阅读面板宽度'}
      aria-valuemin={380} aria-valuemax={720} aria-valuenow={width} tabIndex={0} className="research-split-handle"
      onPointerDown={(event) => { if (event.button !== 0) return; start.current = { x: event.clientX, width: event.currentTarget.parentElement!.clientWidth }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={(event) => { if (start.current) setWidth(clamp(start.current.width + start.current.x - event.clientX)); }}
      onLostPointerCapture={() => { start.current = null; }}
      onKeyDown={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setWidth((value) => clamp(value + (event.key === 'ArrowLeft' ? 24 : -24))); } }} />
    {children}
  </aside>;
}
