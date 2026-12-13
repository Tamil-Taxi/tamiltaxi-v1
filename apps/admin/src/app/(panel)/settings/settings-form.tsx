"use client";

import { SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader } from "@/components/common/page";
import { SaveBar, SettingField, useSettingsDraft, type SettingsDraft } from "@/components/settings/settings-kit";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isAppReleaseKey } from "@/lib/app-releases";
import { isReminderKey } from "@/lib/automations";
import { humanize } from "@/lib/format";
import { KNOWN_KEYS, OTHER_ICON, SETTINGS_TABS, matchFields, type SettingsSection, type SettingsTab } from "@/lib/settings-sections";
import type { SettingsRecord } from "@/lib/types";
import { surgeExample, type SettingValue } from "@/lib/validation";

import { saveSettings } from "../actions";

/** One section: what it does on the left (stacked on top below xl), its fields on the right. */
function SectionCard({
  section,
  form,
  tabLabel,
  extra,
}: {
  section: SettingsSection;
  form: SettingsDraft;
  /** Shown while searching, as results come from every tab. */
  tabLabel?: string;
  extra?: React.ReactNode;
}) {
  const Icon = section.icon;
  const edits = section.fields.filter((f) => form.changed.includes(f.key)).length;
  return (
    <Card className="gap-0 py-0">
      <div className="grid xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="grid content-start gap-2.5 border-b bg-muted/40 p-5 xl:border-r xl:border-b-0">
          {tabLabel && <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{tabLabel}</p>}
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-coral-50 text-coral-600">
              <Icon className="size-4" aria-hidden />
            </span>
            <h2 className="font-heading text-base font-semibold text-navy-900">{section.title}</h2>
            {edits > 0 && (
              <span className="ml-auto rounded-full bg-coral-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-coral-700 tabular-nums">
                {edits} unsaved
              </span>
            )}
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{section.description}</p>
          {extra}
        </div>
        <div className="grid content-start gap-x-6 gap-y-5 p-5 sm:grid-cols-2 2xl:grid-cols-3">
          {section.fields.map((f) => (
            <SettingField key={f.key} field={f} form={form} />
          ))}
        </div>
      </div>
    </Card>
  );
}

/**
 * One settings tab over GET/PUT /admin/settings (lib/settings-sections.ts). Every key the API returns has a place:
 * known ones in their sections, anything newer in "Other" on the last tab; reminder keys are edited on Engage ›
 * Automations and app versions on Settings › Apps instead. Find a setting searches every tab, and a result can be
 * edited right there. Only changed keys are sent.
 */
export function SettingsForm({ initial, tab: slug }: { initial: SettingsRecord; tab: string }) {
  const [types] = useState(() => Object.fromEntries(Object.entries(initial).filter(([k]) => !isReminderKey(k) && !isAppReleaseKey(k))) as Record<string, SettingValue>);
  const form = useSettingsDraft(types, saveSettings);
  const [find, setFind] = useState("");

  const unknown = Object.keys(types).filter((k) => !KNOWN_KEYS.has(k));
  const other: SettingsSection | null = unknown.length
    ? {
        title: "Other",
        description: "Settings added in newer API versions.",
        icon: OTHER_ICON,
        fields: unknown.map((k) => ({ key: k, label: humanize(k.replace(/([a-z])([A-Z])/g, "$1_$2")), hint: k })),
      }
    : null;
  // Only the keys this API has (an older server may lack some).
  const tabs: readonly SettingsTab[] = SETTINGS_TABS.map((t, i) => ({
    ...t,
    sections: [...t.sections, ...(other && i === SETTINGS_TABS.length - 1 ? [other] : [])]
      .map((s) => ({ ...s, fields: s.fields.filter((f) => f.key in types) }))
      .filter((s) => s.fields.length > 0),
  }));
  const tab = tabs.find((t) => t.slug === slug) ?? tabs[0];

  const query = find.trim();
  const results = query
    ? tabs.flatMap((t) => t.sections.map((s) => ({ tab: t, section: { ...s, fields: matchFields(s, query) } }))).filter((r) => r.section.fields.length > 0)
    : null;
  const matches = results?.reduce((n, r) => n + r.section.fields.length, 0) ?? 0;
  const shown = results ?? tab.sections.map((section) => ({ tab, section }));
  const editedSections = tabs.flatMap((t) => t.sections.filter((s) => s.fields.some((f) => form.changed.includes(f.key))).map((s) => s.title));

  const sens = Number(form.draft.surgeSensitivity);
  const cap = Number(form.draft.maxMultiplier);
  const example = Number.isFinite(sens) && Number.isFinite(cap) ? surgeExample(3, sens, cap) : null;
  const surgeExtra =
    example !== null ? (
      <p className="w-fit rounded-md bg-coral-50 px-2.5 py-1.5 text-xs text-coral-700">
        Example: 6 bookings, 2 free drivers → ratio 3 → 1 + {sens} × 2 = <b>{example.toFixed(2)}×</b>
        {form.draft.dynamicSurgeEnabled === false ? " (dynamic surge is off)" : ""}
      </p>
    ) : null;

  return (
    <form noValidate onSubmit={form.submit} className="grid gap-5">
      <PageHeader
        title="Settings"
        description={
          results
            ? `${matches} setting${matches === 1 ? "" : "s"} match “${query}” across all tabs.`
            : `${tab.summary} Changes apply within ~15 seconds.`
        }
        actions={
          <div className="relative w-full sm:w-80">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Find a setting in any tab"
              aria-label="Find a setting in any tab, e.g. radius, surge, pause"
              className="h-9 bg-card pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setFind("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-navy-900"
              >
                <XIcon className="size-4" aria-hidden />
              </button>
            )}
          </div>
        }
      />

      {results?.length === 0 && (
        <Card>
          <EmptyState icon={SearchXIcon} title={`No setting matches “${query}”`} description="Try another word, like radius, surge, night or pause." />
        </Card>
      )}

      {shown.map(({ tab: t, section }) => (
        <SectionCard
          key={`${t.slug}/${section.title}`}
          section={section}
          form={form}
          tabLabel={results ? t.label : undefined}
          extra={section.title === "Surge" ? surgeExtra : undefined}
        />
      ))}

      <SaveBar form={form} where={editedSections.join(", ")} />
    </form>
  );
}
