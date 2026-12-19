import { cloneElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type HTMLAttributes, type ReactElement } from 'react';
import { createPortal } from 'react-dom';

export interface CanvasTooltipContent {
  label: string;
  shortcut?: string;
  side?: 'top' | 'bottom';
}

interface CanvasTooltipProps extends CanvasTooltipContent {
  children: ReactElement<HTMLAttributes<HTMLElement>>;
}

const gap = 6;
const inset = 8;
let lastClosed = -Infinity;

export function CanvasTooltip({ children, label, shortcut, side = 'bottom' }: CanvasTooltipProps) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const escapeListener = useRef<AbortController | null>(null);
  const shown = useRef(false);

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    escapeListener.current?.abort();
    if (shown.current) lastClosed = performance.now();
    shown.current = false;
  }, []);

  const close = useCallback(() => {
    cancel();
    setAnchor(null);
  }, [cancel]);

  function show(element: HTMLElement, immediate = false) {
    window.clearTimeout(timer.current);
    if (element.matches(':disabled') || element.getAttribute('aria-expanded') === 'true' || shown.current) return;
    const open = () => {
      if (!element.isConnected || element.matches(':disabled') || element.getAttribute('aria-expanded') === 'true') {
        close();
        return;
      }
      shown.current = true;
      setAnchor(element);
    };
    escapeListener.current?.abort();
    escapeListener.current = new AbortController();
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    }, { capture: true, signal: escapeListener.current.signal });
    if (immediate || performance.now() - lastClosed < 350) open();
    else timer.current = window.setTimeout(open, 160);
  }

  useEffect(() => cancel, [cancel]);

  useLayoutEffect(() => {
    if (!anchor) return;
    const panel = panelRef.current;
    if (!panel) return;
    let frame = 0;
    const position = () => {
      if (!anchor.isConnected || anchor.getAttribute('aria-expanded') === 'true') {
        close();
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const { clientWidth, clientHeight } = anchor.ownerDocument.documentElement;
      const { offsetWidth: width, offsetHeight: height } = panel;
      const above = rect.top - gap - inset;
      const below = clientHeight - rect.bottom - gap - inset;
      const top = (side === 'top' ? above >= height || above >= below : below < height && above > below)
        ? rect.top - gap - height : rect.bottom + gap;
      const left = (rect.left + rect.right - width) / 2;
      panel.style.left = `${Math.max(inset, Math.min(left, clientWidth - width - inset))}px`;
      panel.style.top = `${Math.max(inset, Math.min(top, clientHeight - height - inset))}px`;
      panel.style.visibility = rect.bottom <= 0 || rect.top >= clientHeight || rect.right <= 0 || rect.left >= clientWidth ? 'hidden' : '';
      frame = window.requestAnimationFrame(position);
    };
    position();
    return () => window.cancelAnimationFrame(frame);
  }, [anchor, close, side]);

  const props = children.props;
  const host = anchor?.closest('dialog') ?? anchor?.closest('[data-craft-lab-shell]');
  return <>
    {cloneElement(children, {
      'aria-describedby': anchor ? [props['aria-describedby'], id].filter(Boolean).join(' ') : props['aria-describedby'],
      onPointerEnter: (event) => {
        props.onPointerEnter?.(event);
        if (event.pointerType !== 'touch') show(event.currentTarget);
      },
      onPointerLeave: (event) => { close(); props.onPointerLeave?.(event); },
      onPointerDown: (event) => { close(); props.onPointerDown?.(event); },
      onClick: (event) => { close(); props.onClick?.(event); },
      onFocus: (event) => {
        props.onFocus?.(event);
        if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget, true);
      },
      onBlur: (event) => { close(); props.onBlur?.(event); },
    })}
    {host && createPortal(
      <div ref={panelRef} id={id} role="tooltip"
        className="pointer-events-none fixed z-60 flex max-w-[calc(100vw-1rem)] items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) px-2 py-1 text-(length:--cl-font-caption) font-medium text-(color:--cl-text) shadow-(--cl-shadow-float)">
        <span className="min-w-0 wrap-anywhere">{label}</span>
        {shortcut && <kbd className="shrink-0 rounded border border-(--cl-border-strong) bg-(--cl-bg) px-1 py-0.5 font-mono text-[10px] leading-none text-(color:--cl-text-subtle)">{shortcut}</kbd>}
      </div>, host,
    )}
  </>;
}
