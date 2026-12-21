import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { getProfile } from "@/lib/settings";
import { Sidebar } from "@/components/sidebar";
import { logoutAction } from "../actions-auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await getProfile(getDb());
  return (
    <div className="lg:flex">
      <Sidebar systemName={profile.systemName} userName={user.name} logout={logoutAction} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
