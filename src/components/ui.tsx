import { logout } from "@/app/actions/auth";

const input = "min-h-11 w-full rounded-control border border-slate-muted/40 bg-white px-3 text-base text-slate-ink disabled:bg-wash disabled:text-slate-muted";

export function Field({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      <input name={name} className={input} {...props} />
      {hint && <span className="block text-xs text-slate-muted">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, name, hint, children, ...props }: { label: string; name: string; hint?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      <select name={name} className={input} {...props}>{children}</select>
      {hint && <span className="block text-xs text-slate-muted">{hint}</span>}
    </label>
  );
}

export function Check({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name={name} className="mt-1 size-5 accent-leaf" {...props} />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-slate-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-leaf/15 bg-white p-5 sm:p-6">
      {title && <h2 className="mb-4 font-display text-xl font-semibold text-leaf">{title}</h2>}
      {children}
    </section>
  );
}

export function Forbidden({ what }: { what: string }) {
  return (
    <Card title="You do not have access">
      <p className="text-slate-muted">Your role cannot {what}. Ask the restaurant owner if you need access.</p>
    </Card>
  );
}

export function LogoutButton() {
  return (
    <form action={logout}>
      <button type="submit" className="min-h-11 rounded-control px-3 text-sm font-medium text-slate-muted hover:text-chilli">Log out</button>
    </form>
  );
}

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-leaf">{title}</h1>
      {children}
    </main>
  );
}
