/// <reference lib="esnext" />
// Runs a step that may throw on an unexpected shape of data (the processing of a company's facts, ui/App.tsx) and keeps
// the error instead of letting it blank the page (UI review U14): the App then shows ui/ErrorBoundary.tsx DrawFailed.
// fundamentals' own
export type Attempt<T> = { value: T; error: null } | { value: null; error: Error };

export function attempt<T>(run: () => T): Attempt<T> {
  try {
    return { value: run(), error: null };
  } catch (e) {
    return { value: null, error: e instanceof Error ? e : new Error(String(e)) };
  }
}
