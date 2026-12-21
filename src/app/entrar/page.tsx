import { hasAnyUser } from "@/lib/auth";
import { getDb } from "@/db";
import { getProfile } from "@/lib/settings";
import { AuthForm } from "./auth-form";

export const dynamic = "force-dynamic";

export default async function EntrarPage() {
  const firstAccess = !(await hasAnyUser());
  const profile = await getProfile(getDb());
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-1 text-xl font-semibold tracking-tight">{profile.systemName}</h1>
        <p className="mb-6 text-sm text-ink-soft">
          {firstAccess
            ? "Primeiro acesso: crie a conta de dona do sistema. Depois disso, o cadastro fica fechado."
            : "Entre com seu e-mail e senha."}
        </p>
        <AuthForm mode={firstAccess ? "setup" : "login"} />
      </div>
    </main>
  );
}
