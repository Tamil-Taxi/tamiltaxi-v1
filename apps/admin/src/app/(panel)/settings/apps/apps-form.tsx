"use client";

import { CircleCheckIcon, ExternalLinkIcon, TriangleAlertIcon } from "lucide-react";

import { SaveBar, SettingField, useSettingsDraft, type SettingsDraft } from "@/components/settings/settings-kit";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APPS, minimumSummary, type AppInfo } from "@/lib/app-releases";
import type { AppReleaseSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

import { saveAppSettings } from "../../actions";

/** One app: icon and package, its three settings and what the minimum does right now. */
function AppCard({ app, form }: { app: AppInfo; form: SettingsDraft }) {
  const minError = form.errors[app.minKey];
  const status = minimumSummary(app, String(form.draft[app.minKey] ?? ""));
  const storeUrl = String(form.draft[app.storeKey] ?? "").trim();
  const StatusIcon = status.isForced ? TriangleAlertIcon : CircleCheckIcon;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a 13 KB static launcher icon */}
        <img src={app.icon} alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl border" />
        <div className="min-w-0 flex-1">
          <CardTitle className="text-lg font-semibold text-navy-900">{app.name}</CardTitle>
          <CardDescription className="truncate font-mono text-xs">{app.packageName}</CardDescription>
        </div>
        {storeUrl.startsWith("https://") && (
          <a
            href={storeUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-navy-700 hover:text-coral-600"
          >
            Google Play <ExternalLinkIcon className="size-3.5" aria-hidden />
          </a>
        )}
      </CardHeader>
      <CardContent className="grid gap-x-6 gap-y-5 border-t pt-5 sm:grid-cols-2">
        <SettingField field={{ key: app.latestKey, label: "Latest version", hint: "The version live on Google Play, e.g. 0.1.5" }} form={form} />
        <SettingField field={{ key: app.minKey, label: "Minimum version", hint: "Older versions must update first. Empty = no minimum" }} form={form} />
        <SettingField field={{ key: app.storeKey, label: "Google Play link", hint: "Where Update now goes" }} form={form} className="sm:col-span-2" />
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm sm:col-span-2",
            status.isForced && !minError ? "bg-warning-tint text-warning-text" : "bg-muted text-navy-700",
          )}
        >
          <StatusIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="grid gap-0.5">
            <p className="font-medium">{minError ? "Fix the minimum version to save." : status.text}</p>
            <p className="text-xs opacity-80">
              Only versions from {app.firstWithUpdateScreen} have the update screen; older ones keep working whatever the minimum.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Settings › Apps: per app, the latest version on Google Play, the minimum version (older apps show "needs to be
 * updated" and open the Play link) and the link. One draft for both apps; only changed keys are sent.
 */
export function AppsForm({ initial, isSupported }: { initial: AppReleaseSettings; isSupported: boolean }) {
  const form = useSettingsDraft(initial as unknown as Record<string, string>, saveAppSettings);
  return (
    <form noValidate onSubmit={form.submit} className="grid gap-4">
      {!isSupported && (
        <p className="rounded-lg bg-warning-tint px-4 py-3 text-sm text-warning-text">
          The API on this server doesn&apos;t have app versions yet. Deploy the latest API to set them.
        </p>
      )}
      <fieldset disabled={!isSupported} className="grid min-w-0 items-start gap-4 2xl:grid-cols-2">
        {APPS.map((app) => (
          <AppCard key={app.packageName} app={app} form={form} />
        ))}
      </fieldset>
      <SaveBar form={form} label="Save apps" disabled={!isSupported} />
    </form>
  );
}
