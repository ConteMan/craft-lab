import {
  cloneElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentPropsWithRef, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CanvasTooltip, type CanvasTooltipContent } from './CanvasTooltip';

export const menuItemClass = 'flex w-full items-center justify-between gap-2 rounded-(--cl-radius-control) px-2 py-1.5 text-left text-(length:--cl-font-body) transition-colors hover:bg-(--cl-hover) active:bg-(--cl-pressed) focus-visible:bg-(--cl-hover) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--cl-accent) aria-pressed:bg-(--cl-hover) aria-pressed:text-(color:--cl-text)';
export const canvasPillClass = 'inline-flex min-w-0 items-center gap-1 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg)/70 px-1.5 text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) aria-expanded:bg-(--cl-hover)';

interface CanvasPopoverProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: 'left' | 'right' | 'center';
  panelClassName?: string;
  focusPanelOnPointerOpen?: boolean;
  tooltip?: CanvasTooltipContent;
  trigger: ReactElement<ComponentPropsWithRef<'button'>>;
  children: ReactNode | ((close: () => void) => ReactNode);
}

const itemSelector = '[data-menu-item]:not(:disabled)';
const focusableSelector = 'button:not(:disabled, [tabindex="-1"]), input:not(:disabled), [href], [tabindex="0"]';
const viewportGap = 8;
const triggerGap = 4;

export function CanvasPopover({
  open, onOpenChange, align = 'left', panelClassName = '', focusPanelOnPointerOpen = false, tooltip, trigger, children,
}: CanvasPopoverProps) {
  const id = useId();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const openingKey = useRef<string | null>(null);
  const openedByPointer = useRef(false);
  const dismissRef = useRef<(restoreFocus?: boolean) => void>(() => {});
  const [portalHost, setPortalHost] = useState<Element | null>(null);
  const bindTrigger = useCallback((element: HTMLButtonElement | null) => {
    triggerRef.current = element;
    if (element) setPortalHost(element.closest('dialog') ?? element.closest('[data-craft-lab-shell]') ?? element.ownerDocument.body);
  }, []);

  function changeOpen(next: boolean) {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  }

  function dismiss(restoreFocus = false) {
    changeOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    dismissRef.current = dismiss;
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    const content = contentRef.current;
    if (!isOpen || !anchor || !panel || !content) return;

    function positionPanel() {
      if (!anchor || !panel || !content) return;
      const rect = anchor.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const below = Math.max(0, clientHeight - rect.bottom - triggerGap - viewportGap);
      const above = Math.max(0, rect.top - triggerGap - viewportGap);
      const style = getComputedStyle(panel);
      const desiredHeight = content.offsetHeight + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      const openAbove = desiredHeight > below && above > below;
      const availableHeight = openAbove ? above : below;
      const width = panel.offsetWidth;
      const alignedLeft = align === 'right' ? rect.right - width : align === 'center' ? (rect.left + rect.right - width) / 2 : rect.left;
      panel.style.left = `${Math.max(viewportGap, Math.min(alignedLeft, clientWidth - width - viewportGap))}px`;
      panel.style.maxHeight = desiredHeight > availableHeight ? `${availableHeight}px` : '';
      panel.style.overflowY = desiredHeight > availableHeight ? 'auto' : '';
      panel.style.top = `${openAbove ? Math.min(clientHeight - viewportGap, rect.top - triggerGap) - panel.offsetHeight : Math.max(viewportGap, rect.bottom + triggerGap)}px`;
      panel.style.visibility = rect.bottom <= 0 || rect.top >= clientHeight || rect.right <= 0 || rect.left >= clientWidth ? 'hidden' : '';
    }

    positionPanel();
    const observer = new ResizeObserver(positionPanel);
    observer.observe(anchor);
    observer.observe(content);
    window.addEventListener('resize', positionPanel);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', positionPanel);
    };
  });

  useLayoutEffect(() => {
    if (!isOpen || !panelRef.current) return;
    const panel = panelRef.current;
    const items = panel.querySelectorAll<HTMLElement>(itemSelector);
    const first = openingKey.current === 'ArrowUp' ? items[items.length - 1] : items[0];
    const focusTarget = openingKey.current ? first :
      openedByPointer.current && focusPanelOnPointerOpen ? panel : panel.querySelector<HTMLElement>(focusableSelector);
    (focusTarget ?? panel).focus({ preventScroll: true });
    focusTarget?.scrollIntoView({ block: 'nearest' });
    openingKey.current = null;
  }, [isOpen, portalHost, focusPanelOnPointerOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const frameDocuments = new Set<Document>();
    let frameFocusCheck = 0;

    function closeOutside(event: Event) {
      const path = event.composedPath();
      if (triggerRef.current && path.includes(triggerRef.current)) return;
      if (panelRef.current && path.includes(panelRef.current)) return;
      dismissRef.current();
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      dismissRef.current(true);
    }

    function watchFrame(frame: HTMLIFrameElement) {
      const frameDocument = frame.contentDocument;
      if (!frameDocument || frameDocuments.has(frameDocument)) return;
      frameDocuments.add(frameDocument);
      frameDocument.addEventListener('pointerdown', closeOutside, true);
      frameDocument.addEventListener('keydown', closeOnEscape, true);
    }

    function watchLoadedFrame(event: Event) {
      if (event.target instanceof HTMLIFrameElement) watchFrame(event.target);
    }

    function checkFrameFocus() {
      window.clearTimeout(frameFocusCheck);
      frameFocusCheck = window.setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) dismissRef.current();
      }, 0);
    }

    document.querySelectorAll('iframe').forEach(watchFrame);
    document.addEventListener('load', watchLoadedFrame, true);
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    window.addEventListener('blur', checkFrameFocus);
    return () => {
      window.clearTimeout(frameFocusCheck);
      window.removeEventListener('blur', checkFrameFocus);
      document.removeEventListener('load', watchLoadedFrame, true);
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
      for (const frameDocument of frameDocuments) {
        frameDocument.removeEventListener('pointerdown', closeOutside, true);
        frameDocument.removeEventListener('keydown', closeOnEscape, true);
      }
    };
  }, [isOpen]);

  function moveFocus(event: ReactKeyboardEvent) {
    if (event.defaultPrevented || event.altKey) return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(itemSelector) ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (!items.length || (index < 0 && document.activeElement !== panelRef.current && event.currentTarget !== triggerRef.current)) return;

    let next: number;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = items.length - 1; break;
      case 'ArrowDown': next = (index + 1) % items.length; break;
      case 'ArrowUp': next = index <= 0 ? items.length - 1 : index - 1; break;
      default: return;
    }
    event.preventDefault();
    items[next].focus();
  }

  function handleTriggerKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    trigger.props.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (isOpen) {
      moveFocus(event);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openingKey.current = event.key;
      openedByPointer.current = false;
      changeOpen(true);
    }
  }

  const triggerButton = cloneElement(trigger, {
        id: `${id}-trigger`,
        ref: bindTrigger,
        'aria-expanded': isOpen,
        'aria-haspopup': 'dialog',
        'aria-controls': isOpen ? id : undefined,
        onClick: (event) => {
          trigger.props.onClick?.(event);
          if (event.defaultPrevented) return;
          if (!isOpen) openedByPointer.current = event.detail > 0 && window.matchMedia('(hover: hover)').matches;
          changeOpen(!isOpen);
        },
        onKeyDown: handleTriggerKey,
  });

  return (
    <>
      {tooltip ? <CanvasTooltip {...tooltip}>{triggerButton}</CanvasTooltip> : triggerButton}
      {isOpen && portalHost && createPortal(
        <div ref={panelRef} id={id} role="dialog" aria-labelledby={`${id}-trigger`} tabIndex={-1}
          data-floating-ui="true" onKeyDown={moveFocus}
          className={`fixed z-50 max-w-[calc(100vw-1rem)] cursor-default overscroll-contain rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-1 text-(color:--cl-text) shadow-(--cl-shadow-float) outline-none ${panelClassName}`}>
          <div ref={contentRef} className="flex flex-col gap-0.5">
            {typeof children === 'function' ? children(() => dismiss(true)) : children}
          </div>
        </div>, portalHost,
      )}
    </>
  );
}
