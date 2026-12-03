import type { Metadata } from "next";
import { savePaymentSettings } from "@/app/actions/settings";
import { ActionForm } from "@/components/action-form";
import { Card, Check, Forbidden } from "@/components/ui";
import { getAccess } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { isRazorpayConfigured } from "@/lib/server/config";

export const metadata: Metadata = { title: "Payment settings" };

const MODES = [
  { value: "pay_at_counter", title: "Pay at counter", text: "Guests order from the table and pay the cashier. Staff mark the order as paid." },
  { value: "pay_online", title: "Pay online", text: "Guests pay with Razorpay (UPI, cards) before the kitchen sees the order." },
  { value: "both", title: "Guest chooses", text: "Guests can pay at the counter or online." },
] as const;

export default async function PaymentSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, role, restaurant } = await getAccess(slug);
  if (!can(role, "settings.payment.write")) return <Forbidden what="change payment settings" />;

  const { data: s } = await supabase.from("restaurant_settings").select("payment_mode, accepting_orders").eq("restaurant_id", restaurant.id).single();
  const razorpay = isRazorpayConfigured();

  return (
    <Card title="Payment settings">
      <ActionForm action={savePaymentSettings} className="space-y-5" submitLabel="Save payment settings">
        <input type="hidden" name="restaurant" value={restaurant.slug} />
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium">How do guests pay for dine-in orders?</legend>
          {MODES.map((m) => {
            const blocked = m.value !== "pay_at_counter" && !razorpay;
            return (
              <label key={m.value} className={`flex items-start gap-3 rounded-control border border-leaf/20 p-3 ${blocked ? "opacity-60" : ""}`}>
                <input type="radio" name="paymentMode" value={m.value} defaultChecked={s?.payment_mode === m.value} disabled={blocked} className="mt-1 size-5 accent-leaf" />
                <span>
                  <span className="block font-medium">{m.title}</span>
                  <span className="block text-sm text-slate-muted">{m.text}</span>
                  {blocked && <span className="block text-sm text-chilli-dark">Needs Razorpay keys on the server first.</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
        <Check name="acceptingOrders" label="Accepting orders" hint="Turn off to pause ordering from all tables, for example at closing time." defaultChecked={s?.accepting_orders ?? true} />
      </ActionForm>
    </Card>
  );
}
