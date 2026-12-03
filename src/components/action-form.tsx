"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/actions/state";

export function SubmitButton({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "danger" | "quiet" }) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-leaf text-white hover:bg-leaf-dark",
    danger: "bg-chilli text-white hover:bg-chilli-dark",
    quiet: "border border-leaf/30 bg-white text-leaf hover:bg-wash",
  }[variant];
  return (
    <button type="submit" disabled={pending} className={`min-h-11 rounded-control px-5 text-sm font-semibold transition-colors disabled:opacity-60 ${styles}`}>
      {pending ? "Working…" : children}
    </button>
  );
}

/** A form wired to a server action. Shows success, errors and per-field messages. */
export function ActionForm({
  action, children, className, submitLabel, submitVariant,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  submitLabel?: string;
  submitVariant?: "primary" | "danger" | "quiet";
}) {
  const [state, formAction] = useActionState(action, {});
  const fieldMessages = Object.entries(state.fieldErrors ?? {});
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <div role="alert" className="rounded-control border border-chilli/40 bg-white px-4 py-3 text-sm text-chilli-dark">
          <p className="font-medium">{state.error}</p>
          {fieldMessages.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {fieldMessages.map(([k, m]) => <li key={k}>{m}</li>)}
            </ul>
          )}
        </div>
      )}
      {state.ok && state.message && (
        <p role="status" className="rounded-control border border-leaf/30 bg-white px-4 py-3 text-sm text-leaf">{state.message}</p>
      )}
      {submitLabel && <SubmitButton variant={submitVariant}>{submitLabel}</SubmitButton>}
    </form>
  );
}
