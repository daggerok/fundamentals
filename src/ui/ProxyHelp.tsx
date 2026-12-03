/// <reference lib="esnext" />
// The one place that shows how to start the local SEC proxies (UI review U10, U34: the command was written three
// times). Drawn only on a local host, where a proxy can run; a visitor of the hosted page never sees a dev command
import * as React from 'react';
import { PROXY_COMMAND } from '../app/sec-client';

/** `label` is the line above the command; `codeClass` colours the command block (the palette's mono block) */
export function ProxyHelp({ label, codeClass }: { label: string; codeClass: string }) {
  return (
    <div className="space-y-1" data-proxy-help>
      <div className="text-[10px] opacity-80">{label}</div>
      <pre className={`${codeClass} overflow-x-auto rounded p-2 font-mono text-[11px]`}>{PROXY_COMMAND}</pre>
    </div>
  );
}
