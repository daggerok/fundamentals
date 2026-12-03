/// <reference lib="esnext" />
// The status line of the page (UI review U13): a polite live region that tells a screen reader what loads and which
// company came on screen; the eye already sees the spinner of the load button and the dimmed dashboard, so the line is
// visually hidden. What it says is app/status.ts loadStatus; a failure is the Banner's role="alert". fundamentals' own
import * as React from 'react';
import { t } from '../app/i18n';
import type { LoadStatus } from '../app/status';

function words(s: LoadStatus): string {
  if (s.kind === 'list') return t('Loading the ticker list…');
  if (s.kind === 'company') return t('Loading {sym}…', { sym: s.sym });
  if (s.kind === 'compare') return t('Comparing {list}', { list: s.list });
  if (s.kind === 'done') return t('{sym} on screen: {title}', { sym: s.sym, title: s.title });
  return '';
}

export function StatusLine({ status }: { status: LoadStatus }) {
  return (
    <p role="status" className="sr-only" data-status={status.kind}>
      {words(status)}
    </p>
  );
}
