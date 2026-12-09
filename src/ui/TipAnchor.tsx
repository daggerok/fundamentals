/// <reference lib="esnext" />
// A small thing with a themed tooltip (ui/Tip.tsx) that shows on a mouse hover, on a key focus and on a tap; a second tap,
// a tap outside, Esc or a scroll closes it. The tooltip lets the pointer through, so a click on what lies under it works.
// Used by the verdict marks and the stars (rules/reusable-components.md); `tip` is the content of the tooltip
import * as React from 'react';
import { useEffect, useRef } from 'react';
import { KEYS_ATTR } from '../app/focus';
import { Tip } from './Tip';
import { useTip } from './useTip';

const REST_MS = 200;

export function TipAnchor({ tip, width = 340, label, className = '', style, children, ...data }: {
  tip: React.ReactNode;
  width?: number;
  /** the accessible name of the anchor when its drawn text is hidden from a screen reader */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
} & { [k: `data-${string}`]: string | boolean | undefined }) {
  const { shown, id, show, hide } = useTip();
  const box = useRef<HTMLSpanElement>(null);
  const touched = useRef(false);
  useEffect(() => {
    if (!shown) return undefined;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) hide(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [shown]);
  return (
    <span ref={box} tabIndex={0} role="img" aria-label={label} aria-describedby={shown ? id : undefined} className={`cursor-help ${className}`} style={style} data-tip-open={shown ? '' : undefined} {...data}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(REST_MS); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hide(); }}
      onPointerDown={(e) => { touched.current = e.pointerType !== 'mouse'; }}
      onClick={(e) => { if (touched.current) { e.stopPropagation(); if (shown) hide(); else show(); } }}
      onFocus={() => { if (document.documentElement.hasAttribute(KEYS_ATTR)) show(); }}
      onBlur={hide}>
      {children}
      {shown && <Tip id={id} anchor={box.current} width={width} data-verdict-tip><span className="flex flex-col gap-1.5">{tip}</span></Tip>}
    </span>
  );
}
