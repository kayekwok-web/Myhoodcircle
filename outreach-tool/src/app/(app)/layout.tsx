import { Nav } from "@/components/Nav";
import { currentViewer } from "@/lib/auth";
import { getMailConfig } from "@/lib/mail-provider";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await currentViewer();
  if (!viewer.ok) {
    return (
      <main className="public-page">
        <div className="card public-card">
          <h1>{viewer.reason === "signed-out" ? "Sign in required" : "Access denied"}</h1>
          <p>
            {viewer.reason === "signed-out"
              ? "Sign in with your Cursor account to use this tool."
              : "This is a private back-office tool. Only the owner of My Hood Circle can use it."}
          </p>
        </div>
      </main>
    );
  }
  const mail = getMailConfig();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span>
              My Hood Circle <span className="brand-sub">outreach</span>
            </span>
          </div>
          <span className={mail.mode === "live" ? "pill pill-live" : "pill pill-dry"}>
            {mail.mode === "live" ? "Live sending" : "Dry-run: no email is sent"}
          </span>
        </div>
        <Nav />
      </header>
      <div className="container">{children}</div>
    </>
  );
}
