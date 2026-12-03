/// <reference lib="esnext" />
// The two proxy dots (www, data): the icon of the log button in the navbar (UI review U31, pattern slide-down-panels: the
// log button shows the status). LIVE: the brand colour when a proxy answered, red when not, a pulsing yellow data dot
// while a company loads. CACHE: both grey, the proxies are not asked
// fundamentals' own (accounts has no proxies)
import * as React from 'react';

export type ProxyState = { live: boolean; wwwOk: boolean; dataOk: boolean; busy: boolean };

const OFF = 'bg-slate-400/50 dark:bg-slate-600/50';
const ON = 'bg-[var(--brand-ring)]';
const DOWN = 'bg-red-500';

/** the class of each dot, www first */
export function dotClasses({ live, wwwOk, dataOk, busy }: ProxyState): [string, string] {
  if (!live) return [OFF, OFF];
  return [wwwOk ? ON : DOWN, dataOk ? ON : busy ? 'bg-yellow-400 animate-pulse' : DOWN];
}

export function ProxyDots(state: ProxyState) {
  const [www, data] = dotClasses(state);
  return (
    <span className="flex gap-1" aria-hidden="true" data-proxy-indicators={state.live ? 'live' : 'disabled'}>
      <span className={`h-2.5 w-2.5 rounded-full ${www}`} />
      <span className={`h-2.5 w-2.5 rounded-full ${data}`} />
    </span>
  );
}
