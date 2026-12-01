import { WhatsappSupportSettings } from "@/components/admin/whatsapp-support-settings";
import { AccountAnnouncementsAdmin } from "@/components/admin/account-announcements-admin";
import { getWhatsappSupportConfig } from "@/lib/site-support/whatsapp";
import { listAdminAnnouncements } from "@/lib/account/announcements";

export default async function SiteCmsPage() {
  const [whatsapp, announcements] = await Promise.all([
    getWhatsappSupportConfig(),
    listAdminAnnouncements(),
  ]);

  return (
    <main className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Administração</p>
        <h1 className="mt-1 text-3xl font-semibold">Configurações do site</h1>
      </header>
      <WhatsappSupportSettings initialSettings={whatsapp} />
      <AccountAnnouncementsAdmin initialNotices={announcements} />
    </main>
  );
}
