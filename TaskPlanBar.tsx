import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Loader2, XCircle } from 'lucide-react';
import type { TaskStep } from '../types';

export const TaskPlanBar: React.FC<{ steps: TaskStep[] }> = ({ steps }) => {
  const [expanded, setExpanded] = useState(true);

  if (steps.length === 0) return null;

  const completedCount = steps.filter((s) => s.status === 'completed').length;

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-6 pt-2">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition min-h-[44px]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Active Task Plan
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedCount} of {steps.length} steps completed
            </span>
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {expanded && (
          <div className="px-4 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800/70 space-y-2">
            {steps.map((step, idx) => (
              <div key={step.id} className="flex items-start gap-2.5 text-xs">
                <div className="mt-0.5 shrink-0">
                  {step.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : step.status === 'in_progress' ? (
                    <Loader2 className="w-4 h-4 text-sky-500 animate-spin" />
                  ) : step.status === 'failed' ? (
                    <XCircle className="w-4 h-4 text-rose-500" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-slate-800 dark:text-slate-200 font-medium">
                    {idx + 1}. {step.title}
                  </div>
                  {step.note && (
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{step.note}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
