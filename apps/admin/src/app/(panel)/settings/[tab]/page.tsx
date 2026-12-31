import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { adminApi } from "@/lib/api";
import { tabOf } from "@/lib/settings-sections";

import { SettingsForm } from "../settings-form";

export async function generateMetadata({ params }: PageProps<"/settings/[tab]">): Promise<Metadata> {
  const tab = tabOf((await params).tab);
  return { title: tab ? `${tab.label} · Settings` : "Settings" };
}

/** Settings › Fares & fees, Dispatch, Trips, Drivers, Safety & support (lib/settings-sections.ts); Apps has its own page. */
export default async function SettingsTabPage({ params }: PageProps<"/settings/[tab]">) {
  const { tab } = await params;
  if (!tab || !tabOf(tab)) notFound();
  return <SettingsForm initial={await adminApi.settings()} tab={tab} />;
}
