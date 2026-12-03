import Link from "next/link";
import type { Metadata } from "next";
import { signup } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { AuthShell, Field } from "@/components/ui";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell title="Create your owner account">
      <ActionForm action={signup} className="space-y-4" submitLabel="Create account">
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required hint="At least 10 characters, with a letter and a number." />
        <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required />
      </ActionForm>
      <p className="text-sm text-slate-muted">
        Already have an account? <Link className="font-medium text-chilli underline underline-offset-4" href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
