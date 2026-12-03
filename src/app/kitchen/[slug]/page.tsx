import type { Metadata } from "next";
import { getAccess } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { Card, Forbidden, LogoutButton } from "@/components/ui";

export const metadata: Metadata = { title: "Kitchen" };

/** Placeholder for the Kitchen Display System (Module 8). Already protected so staff roles are testable now. */
export default async function KitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { role, restaurant } = await getAccess(slug);
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold text-leaf">{restaurant.name}</h1>
        <LogoutButton />
      </div>
      {can(role, "kitchen.view") ? (
        <Card title="Kitchen display">
          <p className="text-slate-muted">Signed in as {role}. Live orders will appear here in Module 8.</p>
        </Card>
      ) : (
        <Forbidden what="use the kitchen display" />
      )}
    </main>
  );
}
