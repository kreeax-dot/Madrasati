import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { AccountsConsole } from "@/components/adash/AccountsConsole";

export default async function ConsoleAccountsPage({
  searchParams,
}: {
  searchParams?: { role?: string };
}) {
  const { userId } = await requireSuperAdmin();
  const admin = createAdminClient();

  const [profilesRes, schoolsRes, authRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, full_name, role, school_id, created_at")
      .order("created_at", { ascending: false }),
    admin.from("schools").select("id, name").order("name"),
    // Les comptes d'authentification servent à repérer les inscriptions
    // interrompues : un utilisateur créé dans auth mais sans profil ne peut
    // rien faire dans l'app et n'apparaît nulle part ailleurs.
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);

  const profiles = (profilesRes.data ?? []) as any[];
  const schools = (schoolsRes.data ?? []) as { id: string; name: string }[];
  const profileIds = new Set(profiles.map((p) => p.id));

  const ghosts = (authRes.data?.users ?? [])
    .filter((u) => !profileIds.has(u.id))
    .map((u) => ({
      id: u.id,
      email: u.email ?? "—",
      full_name: "",
      role: null as string | null,
      school_id: null as string | null,
      created_at: u.created_at,
      confirmed: Boolean(u.email_confirmed_at),
    }));

  const lastSignIn = new Map(
    (authRes.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]),
  );

  return (
    <AccountsConsole
      currentUserId={userId}
      schools={schools}
      initialRole={searchParams?.role ?? ""}
      accounts={[
        ...profiles.map((p) => ({
          id: p.id,
          email: p.email,
          full_name: p.full_name,
          role: p.role as string | null,
          school_id: p.school_id as string | null,
          created_at: p.created_at as string,
          lastSignIn: lastSignIn.get(p.id) ?? null,
        })),
        ...ghosts.map((g) => ({
          id: g.id,
          email: g.email,
          full_name: g.full_name,
          role: null,
          school_id: null,
          created_at: g.created_at,
          lastSignIn: lastSignIn.get(g.id) ?? null,
        })),
      ]}
    />
  );
}
