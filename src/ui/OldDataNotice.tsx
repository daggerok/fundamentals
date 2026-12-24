/// <reference lib="esnext" />
// The amber line above the sections and in the Overview panel when the newest period of a company is old
// (app/old-data.ts): its marks and verdicts describe that time
import * as React from 'react';
import { t, type Lang } from '../app/i18n';
import { oldDataEnd } from '../app/old-data';

export function OldDataNotice({ newest, now = new Date() }: { newest: string | undefined; lang: Lang; now?: Date }) {
  const date = oldDataEnd(newest, now);
  if (!date) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200" data-old-data>
      {t('Old numbers: the newest period here ended {date}. The marks and verdicts describe that time, not today', { date })}
    </div>
  );
}
