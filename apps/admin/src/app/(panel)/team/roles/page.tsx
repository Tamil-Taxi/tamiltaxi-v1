import {
  BanIcon,
  BanknoteIcon,
  BellRingIcon,
  CheckIcon,
  EyeIcon,
  HexagonIcon,
  IdCardIcon,
  LifeBuoyIcon,
  MapPinnedIcon,
  PencilIcon,
  RouteIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";

import { EmptyState, PageHeader } from "@/components/common/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { adminApi } from "@/lib/api";
import { formatCount } from "@/lib/format";
import { EXTRA_PERMISSIONS, PERMISSION_AREAS, type PermissionArea } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import { DeleteRoleButton, RoleEditor } from "./role-dialogs";

export const metadata: Metadata = { title: "Roles" };

const AREA_ICONS: Record<PermissionArea, LucideIcon> = {
  trips: RouteIcon,
  drivers: IdCardIcon,
  riders: UsersIcon,
  support: LifeBuoyIcon,
  cities: HexagonIcon,
  engage: BellRingIcon,
  finance: BanknoteIcon,
  settings: SettingsIcon,
  system: ServerCogIcon,
};

/** The areas a role has at one level, as chips; nothing when there are none. */
function AreaGroup({ title, icon: Icon, className, chips }: { title: string; icon: LucideIcon; className: string; chips: readonly { key: string; label: string; hint: string; icon?: LucideIcon }[] }) {
  if (chips.length === 0) return null;
  return (
    <div className="grid gap-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
        <Icon className="size-3.5 text-muted-foreground" aria-hidden /> {title}
        <span className="font-normal text-muted-foreground tabular-nums">{chips.length}</span>
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {chips.map(({ key, label, hint, icon: ChipIcon }) => (
          <li key={key} title={hint} className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium", className)}>
            {ChipIcon && <ChipIcon className="size-3.5" aria-hidden />} {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function RolesPage() {
  const { roles } = await adminApi.team();
  return (
    <>
      <PageHeader
        title="Roles"
        description="What each kind of staff may see and change. Owners always have everything; only owners manage the team."
        actions={<RoleEditor />}
      />
      {roles.length === 0 ? (
        <Card className="py-0">
          <EmptyState icon={ShieldCheckIcon} title="No roles yet" description="Make one, e.g. Support or KYC reviewer, then give it to staff." />
        </Card>
      ) : (
        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          {roles.map((role, i) => {
            const members = role._count?.members ?? 0;
            const areas = PERMISSION_AREAS.map((a) => ({ ...a, icon: AREA_ICONS[a.key] }));
            const canChange = areas.filter((a) => role.permissions.includes(`${a.key}.manage`));
            const canView = areas.filter((a) => !canChange.includes(a) && role.permissions.includes(`${a.key}.view`));
            const none = areas.filter((a) => !canChange.includes(a) && !canView.includes(a));
            return (
              <Card
                key={role.id}
                className="animate-in gap-0 py-0 transition-shadow duration-300 fill-mode-backwards fade-in slide-in-from-bottom-3 hover:shadow-md motion-reduce:animate-none"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <div className="flex items-start gap-3.5 border-b p-5">
                  <span className="flex size-11 shrink-0 items-center justify-center brand-tile rounded-xl shadow-sm">
                    {role.isCityScoped ? <MapPinnedIcon className="size-5" aria-hidden /> : <ShieldCheckIcon className="size-5" aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-lg font-semibold text-navy-900">{role.name}</h2>
                    <p className="text-sm text-muted-foreground">{role.description || "No description"}</p>
                  </div>
                </div>
                <div className="grid flex-1 content-start gap-4 p-5">
                  <AreaGroup title="Can change" icon={PencilIcon} className="bg-coral-50 text-coral-700" chips={canChange} />
                  <AreaGroup title="Can only see" icon={EyeIcon} className="bg-info-tint text-navy-700" chips={canView} />
                  <AreaGroup title="Also allowed" icon={CheckIcon} className="bg-success-tint text-success-text" chips={EXTRA_PERMISSIONS.filter((x) => role.permissions.includes(x.key))} />
                  <AreaGroup title="No access" icon={BanIcon} className="border border-dashed text-muted-foreground" chips={none} />
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <UsersRoundIcon className="size-3.5" aria-hidden /> {formatCount(members)} {members === 1 ? "person" : "people"}
                  </span>
                  {role.isCityScoped && (
                    <Badge variant="secondary" className="gap-1">
                      <MapPinnedIcon className="size-3" aria-hidden /> Own cities
                    </Badge>
                  )}
                  <div className="ml-auto flex">
                    <RoleEditor role={role} />
                    <DeleteRoleButton role={role} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
