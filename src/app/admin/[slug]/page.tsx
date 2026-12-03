import Link from "next/link";
import type { Metadata } from "next";
import { getAccess } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Overview" };

const MODE_LABEL: Record<string, string> = { pay_at_counter: "Pay at counter", pay_online: "Pay online", both: "Counter or online" };
const SCHEME_LABEL: Record<string, string> = { regular: "GST registered (regular)", composition: "Composition scheme", unregistered: "Not GST registered" };

export default async function AdminHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, role, restaurant } = await getAccess(slug);

  const [{ data: settings }, { data: tax }, { count: rateCount }] = await Promise.all([
    supabase.from("restaurant_settings").select("payment_mode, accepting_orders").eq("restaurant_id", restaurant.id).maybeSingle(),
    can(role, "settings.tax.read")
      ? supabase.from("restaurant_tax_settings").select("tax_scheme, gstin").eq("restaurant_id", restaurant.id).maybeSingle()
      : Promise.resolve({ data: null }),
    can(role, "settings.tax.read")
      ? supabase.from("tax_rates").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id)
      : Promise.resolve({ count: null }),
  ]);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card title="Payments">
        <p>{MODE_LABEL[settings?.payment_mode ?? "pay_at_counter"]}</p>
        <p className="text-sm text-slate-muted">{settings?.accepting_orders ? "Accepting orders" : "Not accepting orders"}</p>
        {can(role, "settings.payment.write") && <Link className="mt-3 inline-block text-sm font-medium text-chilli underline underline-offset-4" href={`/admin/${slug}/settings/payments`}>Change payment settings</Link>}
      </Card>
      {can(role, "settings.tax.read") && (
        <Card title="GST and invoices">
          <p>{SCHEME_LABEL[tax?.tax_scheme ?? "unregistered"]}</p>
          <p className="text-sm text-slate-muted">{tax?.gstin ? `GSTIN ${tax.gstin}` : "No GSTIN yet"} · {rateCount ?? 0} tax rate{rateCount === 1 ? "" : "s"}</p>
          <Link className="mt-3 inline-block text-sm font-medium text-chilli underline underline-offset-4" href={`/admin/${slug}/settings/tax`}>Open GST settings</Link>
        </Card>
      )}
    </div>
  );
}
