import type { Metadata } from "next";
import { createTaxRate, deleteTaxRate, saveTaxSettings, updateTaxRate } from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Check, Field, Forbidden, SelectField } from "@/components/ui";
import { getAccess } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "GST and invoices" };

export default async function TaxSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, role, restaurant } = await getAccess(slug);
  if (!can(role, "settings.tax.read")) return <Forbidden what="view GST settings" />;
  const canEdit = can(role, "settings.tax.write");

  const [{ data: t }, { data: rates }, { data: states }] = await Promise.all([
    supabase.from("restaurant_tax_settings").select("*").eq("restaurant_id", restaurant.id).single(),
    supabase.from("tax_rates").select("id, name, rate_percent, is_active").eq("restaurant_id", restaurant.id).order("rate_percent"),
    supabase.from("gst_state_codes").select("code, name").order("name"),
  ]);

  return (
    <div className="space-y-6">
      {!canEdit && <p className="rounded-control border border-leaf/20 bg-white px-4 py-3 text-sm text-slate-muted">You can view these settings. Only the owner can change them.</p>}

      <Card title="Tax rates">
        <p className="mb-4 text-sm text-slate-muted">Create the GST rates you charge, then assign them to menu items. Nothing is preset: enter the rates that apply to your business.</p>
        {(rates ?? []).length === 0 && <p className="mb-4 text-sm">No rates yet.</p>}
        <ul className="space-y-3">
          {(rates ?? []).map((r) => (
            <li key={r.id} className="rounded-control border border-leaf/15 p-3">
              <ActionForm action={updateTaxRate} className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto_auto]">
                <input type="hidden" name="restaurant" value={restaurant.slug} />
                <input type="hidden" name="id" value={r.id} />
                <Field label="Name" name="name" defaultValue={r.name} required maxLength={60} disabled={!canEdit} />
                <Field label="Rate (%)" name="ratePercent" defaultValue={String(r.rate_percent)} inputMode="decimal" required disabled={!canEdit} />
                <Check name="isActive" label="Active" defaultChecked={r.is_active} disabled={!canEdit} />
                {canEdit && <SubmitButton variant="quiet">Save</SubmitButton>}
              </ActionForm>
              {canEdit && (
                <ActionForm action={deleteTaxRate} className="mt-2">
                  <input type="hidden" name="restaurant" value={restaurant.slug} />
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton variant="danger">Delete</SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <ActionForm action={createTaxRate} className="mt-5 grid items-end gap-3 border-t border-leaf/10 pt-5 sm:grid-cols-[1fr_8rem_auto_auto]">
            <input type="hidden" name="restaurant" value={restaurant.slug} />
            <Field label="New rate name" name="name" required maxLength={60} />
            <Field label="Rate (%)" name="ratePercent" inputMode="decimal" required hint="Up to 2 decimals" />
            <Check name="isActive" label="Active" defaultChecked />
            <SubmitButton>Add rate</SubmitButton>
          </ActionForm>
        )}
      </Card>

      <Card title="GST settings">
        <ActionForm action={saveTaxSettings} className="space-y-5">
          <input type="hidden" name="restaurant" value={restaurant.slug} />
          <fieldset disabled={!canEdit} className="space-y-5">
            <SelectField label="GST scheme" name="taxScheme" defaultValue={t?.tax_scheme} hint="Regular charges GST on a Tax Invoice. Composition and Not registered issue a Bill of Supply with no tax.">
              <option value="unregistered">Not GST registered</option>
              <option value="regular">Regular (GST registered)</option>
              <option value="composition">Composition scheme</option>
            </SelectField>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="GSTIN" name="gstin" defaultValue={t?.gstin ?? ""} maxLength={15} autoCapitalize="characters" hint="15 characters. The check character is verified." />
              <SelectField label="State" name="stateCode" defaultValue={t?.state_code ?? ""}>
                <option value="">Choose a state</option>
                {(states ?? []).map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
              </SelectField>
              <Field label="Legal name" name="legalName" defaultValue={t?.legal_name ?? ""} maxLength={200} />
              <Field label="Trade name (shown on bills)" name="tradeName" defaultValue={t?.trade_name ?? ""} maxLength={200} />
              <Field label="Address" name="addressLine" defaultValue={t?.address_line ?? ""} maxLength={400} />
              <Field label="City" name="city" defaultValue={t?.city ?? ""} maxLength={100} />
              <Field label="PIN code" name="pincode" defaultValue={t?.pincode ?? ""} inputMode="numeric" maxLength={6} />
              <Field label="FSSAI licence number" name="fssaiLicense" defaultValue={t?.fssai_license ?? ""} inputMode="numeric" maxLength={14} hint="14 digits, printed on invoices" />
            </div>
            <SelectField label="Default tax rate" name="defaultTaxRateId" defaultValue={t?.default_tax_rate_id ?? ""} hint="Used for menu items that have no rate of their own. Required for the Regular scheme.">
              <option value="">None</option>
              {(rates ?? []).map((r) => <option key={r.id} value={r.id}>{r.name} ({String(r.rate_percent)}%)</option>)}
            </SelectField>
            <div className="space-y-3">
              <Check name="pricesIncludeTax" label="Menu prices include GST" hint="On: the guest pays the menu price and tax is shown inside it. Off: tax is added on top." defaultChecked={t?.prices_include_tax ?? true} />
              <Check name="roundTotalToRupee" label="Round bill total to the nearest rupee" hint="The difference is shown as a separate round-off line." defaultChecked={t?.round_total_to_rupee ?? true} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Invoice prefix" name="invoicePrefix" defaultValue={t?.invoice_prefix ?? "INV"} maxLength={4} hint="1 to 4 letters or numbers, e.g. DB gives DB/2627/000001" />
              <Field label="Invoice footer" name="invoiceFooter" defaultValue={t?.invoice_footer ?? ""} maxLength={300} />
            </div>
          </fieldset>
          {canEdit && <SubmitButton>Save GST settings</SubmitButton>}
        </ActionForm>
      </Card>
    </div>
  );
}
