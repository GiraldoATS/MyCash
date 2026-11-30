import { MobileNav, Sidebar } from "@/components/app-shell/nav";
import { requireUser } from "@/lib/auth/dal";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";

  return (
    <div className="bg-muted/30 min-h-full flex-1">
      <Sidebar fullName={user.fullName} email={user.email} isAdmin={isAdmin} />
      <MobileNav isAdmin={isAdmin} />
      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 md:px-8 md:pt-8 md:pb-12">{children}</main>
      </div>
    </div>
  );
}
