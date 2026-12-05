/// <reference lib="esnext" />
// A company that throws while it draws (the dashboard: the header and the section cards) shows this instead of a blank
// page (UI review U14). The last company comes back from IndexedDB on every reload, so a copy that crashes the dashboard
// would crash it again each time, and Full reset lives in ⚙️ Settings: the fallback carries Reset and Full itself
// (SettingsResets, the same buttons). It clears when `resetKey` changes (another company, period, view or currency
// choice): the children get their data as props on every mount and keep none of their own across it
// (lessons-learned 2026-10-24-error-boundary-remount-state). `DrawFailed` is the same notice for a failure before the
// drawing, while the company's facts are processed (ui/App.tsx). `onFail` tells the App when the notice replaces the
// dashboard and when it is gone, so the status line does not say the company is on screen meanwhile (app/status.ts)
// copied from accounts src/viewer/ui/ErrorBoundary.tsx, pattern error-handling (the notice split out as DrawFailed)
import * as React from 'react';
import { Component } from 'react';
import { t } from '../app/i18n';
import { Banner } from './Banner';
import { SettingsResets } from './SettingsResets';

/** `fallback`: drawn in place of the red notice (the embed mode has no resets, ui/EmbedApp.tsx) */
interface Props { resetKey: string; children: React.ReactNode; onFail?: (failed: boolean) => void; fallback?: React.ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown): void {
    console.error('fundamentals: the dashboard failed to draw', error);
    this.props.onFail?.(true);
  }

  componentDidUpdate(prev: Props): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
      this.props.onFail?.(false);
    }
  }

  componentWillUnmount(): void {
    if (this.state.error) this.props.onFail?.(false);
  }

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return this.props.fallback !== undefined ? this.props.fallback : <DrawFailed error={error} />;
  }
}

/** the red notice of a company that could not be drawn, with Reset and Full */
export function DrawFailed({ error }: { error: Error }) {
  return (
    <Banner>
      <div className="flex flex-col gap-2" data-error-boundary>
        <span>{t('This screen could not be drawn: {error}', { error: error.message })}</span>
        <span className="text-xs">{t('Reset usually helps; with Full ticked it also forgets the proxy URLs and the cached company.')}</span>
        <div className="flex"><SettingsResets /></div>
      </div>
    </Banner>
  );
}
