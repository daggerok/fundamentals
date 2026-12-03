/// <reference lib="esnext" />
// Talking to SEC through the local proxies (fundamentals' own code): the one command that starts them and the probe
// that tries the candidate proxy bases in turn

/** the one supported way to start both SEC proxies (package.json serve:proxy), drawn only by ui/ProxyHelp.tsx */
export const PROXY_COMMAND = 'bun install -E && bun serve:proxy';

/** the proxy bases Settings starts with (package.json serve:proxy:www and serve:proxy:data) */
export const DEFAULT_WWW_PROXY = 'http://localhost:8011/proxy';
export const DEFAULT_DATA_PROXY = 'http://localhost:8012/proxy';

/** every proxy base answered with an error or did not answer: the lines go to Debug, the statuses classify the failure */
export class ProbeFailed extends Error {
  constructor(readonly lines: string[], readonly statuses: number[]) {
    super('Proxy not reachable:\n' + lines.join('\n'));
    this.name = 'ProbeFailed';
  }
}

/** the first candidate base that answers `path` with 2xx; ProbeFailed with what each one said otherwise */
export async function probe(cands: string[], path: string): Promise<{ base: string; res: Response }> {
  const lines: string[] = [];
  const statuses: number[] = [];
  for (const b of cands) {
    try {
      const r = await fetch(b + path);
      if (r.ok) return { base: b, res: r };
      lines.push(`${b}${path} -> ${r.status}`);
      statuses.push(r.status);
    } catch (x: unknown) {
      lines.push(`${b}${path} -> ${x instanceof Error ? x.message : String(x)}`);
    }
  }
  throw new ProbeFailed(lines, statuses);
}
