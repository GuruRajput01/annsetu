import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccess } from "@/lib/auth/session";
import { can, homePathFor } from "@/lib/auth/roles";
import { LogoutButton } from "@/components/ui";

/** Layer 2 of access control: only owners and managers may enter the admin area. Others are sent to the kitchen screen. */
export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { role, restaurant } = await getAccess(slug);
  if (!can(role, "admin.view")) redirect(homePathFor(role, restaurant.slug));

  const base = `/admin/${restaurant.slug}`;
  const links = [
    { href: base, label: "Overview", show: true },
    { href: `${base}/settings/payments`, label: "Payments", show: can(role, "settings.payment.write") },
    { href: `${base}/settings/tax`, label: "GST and invoices", show: can(role, "settings.tax.read") },
    { href: `/kitchen/${restaurant.slug}`, label: "Kitchen", show: can(role, "kitchen.view") },
  ].filter((l) => l.show);

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-semibold text-leaf">{restaurant.name}</p>
          <p className="text-sm text-slate-muted">Signed in as {role}</p>
        </div>
        <LogoutButton />
      </header>
      <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="min-h-11 rounded-control border border-leaf/20 bg-white px-4 py-2.5 text-sm font-medium text-leaf hover:bg-wash">
            {l.label}
          </Link>
        ))}
      </nav>
      {!restaurant.isActive && (
        <p role="alert" className="mb-6 rounded-control border border-chilli/40 bg-white px-4 py-3 text-sm text-chilli-dark">This restaurant is deactivated. Guests cannot see its menu.</p>
      )}
      {children}
    </div>
  );
}
