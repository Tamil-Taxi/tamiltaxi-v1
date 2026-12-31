"use client";

import { LockKeyholeIcon, SettingsIcon } from "lucide-react";
import { usePathname } from "next/navigation";

import { SECTION_ITEM, SectionAside, SectionItemBody, SectionLink, SlideIn } from "@/components/layout/section-nav";
import { canOpen, type AdminAccess } from "@/lib/access";
import { SETTINGS_APPEARANCE, SETTINGS_OVERVIEW, visibleSettingsMenu, type SettingsLink } from "@/lib/settings-menu";

import { LoginButton } from "./login-button";

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{children}</p>;
}

/** The Settings menu, from 1280 px up; narrower screens keep the page tabs. [email] undefined: the API can't say. */
export function SettingsNav({ access, email }: { access: AdminAccess | null; email: string | null | undefined }) {
  const pathname = usePathname();
  const item = ({ href, label, icon }: SettingsLink) => <SectionLink key={href} href={href} label={label} icon={icon} isActive={pathname === href} />;
  return (
    <SectionAside title="Settings" icon={SettingsIcon} className="-my-8 -ml-6 xl:block">
      <nav aria-label="Settings sections" className="grid gap-5">
        {canOpen(access, SETTINGS_OVERVIEW.href) && <SlideIn index={0}>{item(SETTINGS_OVERVIEW)}</SlideIn>}
        <SlideIn index={1} className="grid gap-1">
          <GroupLabel>Account</GroupLabel>
          {email !== undefined && (
            <LoginButton email={email} className={SECTION_ITEM}>
              <SectionItemBody icon={LockKeyholeIcon} label="Login & security" />
            </LoginButton>
          )}
          {item(SETTINGS_APPEARANCE)}
        </SlideIn>
        {visibleSettingsMenu(access).map((g, i) => (
          <SlideIn key={g.label} index={i + 2} className="grid gap-1">
            <GroupLabel>{g.label}</GroupLabel>
            {g.links.map(item)}
          </SlideIn>
        ))}
      </nav>
    </SectionAside>
  );
}
