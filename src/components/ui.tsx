"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import type { FormResult } from "./use-form-action";

export function Feedback({ state }: { state?: FormResult }) {
  if (state?.error) return <p className="text-sm text-bad" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="text-sm text-ok" role="status">{state.ok}</p>;
  return null;
}

/** Janela sobreposta (usa <dialog> nativo: Esc fecha, foco preso dentro). */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} rounded-xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40`}
    >
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Fechar" className="text-ink-soft hover:text-ink">
              <X size={18} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Field({ label, htmlFor, children, hint, className }: { label: string; htmlFor?: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

/** Botão que chama uma server action (sem formulário), com confirmação opcional. */
export function ActionButton({
  action,
  children,
  confirm,
  className = "btn-ghost",
  title,
  onDone,
}: {
  action: () => Promise<FormResult>;
  children: React.ReactNode;
  confirm?: string;
  className?: string;
  title?: string;
  onDone?: (r: FormResult) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        title={title}
        aria-label={title}
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            const r = await action();
            setErr(r?.error);
            onDone?.(r);
          });
        }}
      >
        {children}
      </button>
      {err && <span className="mt-1 text-xs text-bad" role="alert">{err}</span>}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number | null; label?: string }) {
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full" style={{ width: `${v}%`, background: "var(--series-1)" }} />
      </div>
    </div>
  );
}
