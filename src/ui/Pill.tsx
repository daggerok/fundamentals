/// <reference lib="esnext" />
// A choice of one among a few short options (period, view, data source, theme, palette, language), in the toolbar and in
// Settings: one component for both (rules/reusable-components.md). Becomes accounts Pills.tsx and Toggle.tsx in P4-6
import * as React from 'react';
import type { AccentPalette } from '../main';

/** an option may be switched off with a tip that says why (mode I of a company without 6-K reports) */
export type PillOption = string | { k: string; l: string; disabled?: boolean; tip?: string };
export const Pill = ({
  value,
  options,
  onChange,
  dark,
  title,
  accent,
}: {
  value: string;
  options: PillOption[];
  onChange: (k: string) => void;
  dark: boolean;
  title?: string;
  accent: AccentPalette;
}) => (
  <div
    title={title}
    className={`flex-shrink-0 flex items-center rounded-lg p-0.5 border ${dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}
  >
    {options.map((opt) => {
      const k = typeof opt === 'string' ? opt : opt.k;
      const l = typeof opt === 'string' ? opt : opt.l;
      const off = typeof opt !== 'string' && !!opt.disabled;
      const tip = typeof opt === 'string' ? undefined : opt.tip;
      return (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          disabled={off}
          title={tip}
          aria-label={tip ? `${l}: ${tip}` : undefined}
          className={`px-2.5 py-1 rounded-md text-sm font-bold leading-none transition-all ${
            value === k
              ? accent.pillActive
              : dark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-500 hover:text-slate-700'
          } ${off ? 'opacity-40 cursor-not-allowed' : ''}`}
        >
          {l}
        </button>
      );
    })}
  </div>
);
