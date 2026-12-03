import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createRestaurant } from "@/app/actions/onboarding";
import { ActionForm } from "@/components/action-form";
import { AuthShell, Field } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your restaurant" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: addAnother } = await searchParams;
  const { supabase, user } = await requireUser();
  // If this person already belongs to a restaurant, send them to it instead of creating another by accident.
  const { data } = await supabase.from("memberships").select("restaurants!inner(slug)").eq("user_id", user.id).limit(1);
  if (!addAnother && data && data.length > 0) redirect("/admin");

  return (
    <AuthShell title="Name your restaurant">
      <p className="text-slate-muted">You can add GST details, tables and your menu next.</p>
      <ActionForm action={createRestaurant} className="space-y-4" submitLabel="Create restaurant">
        <Field label="Restaurant name" name="name" required minLength={2} maxLength={120} />
        <Field label="Web address (optional)" name="slug" maxLength={40} hint="Letters, numbers and hyphens. Printed inside your table QR codes, so it cannot be changed later. Leave blank to use your restaurant name." />
      </ActionForm>
    </AuthShell>
  );
}
