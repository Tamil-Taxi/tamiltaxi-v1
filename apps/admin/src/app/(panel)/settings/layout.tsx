import { SettingsNav } from "@/components/settings/settings-nav";
import { getAccess } from "@/lib/access-server";

/** Every Settings page: the section menu on the left (from 1280 px), the page beside it. */
export default async function SettingsLayout({ children }: LayoutProps<"/settings">) {
  const me = await getAccess();
  return (
    <div className="xl:grid xl:grid-cols-[14.5rem_minmax(0,1fr)] xl:items-start xl:gap-8">
      <SettingsNav access={me} email={me?.email} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
