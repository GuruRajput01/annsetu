import Link from "next/link";
import type { Metadata } from "next";
import { login } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { AuthShell, Field } from "@/components/ui";
import { safeNextPath } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Log in to your restaurant">
      <ActionForm action={login} className="space-y-4" submitLabel="Log in">
        <input type="hidden" name="next" value={safeNextPath(next)} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="text-sm text-slate-muted">
        New restaurant? <Link className="font-medium text-chilli underline underline-offset-4" href="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}
