import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { adminApi } from "@/lib/api";
import { param } from "@/lib/paging";
import { hrefForOldSection, tabOf } from "@/lib/settings-sections";

import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: `${tabOf("")?.label} · Settings` };

/** Settings › Fares & fees, the first tab. Old links to a section (?section=…) go to the tab that has it now. */
export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const moved = hrefForOldSection(param((await searchParams).section));
  if (moved) redirect(moved);
  return <SettingsForm initial={await adminApi.settings()} tab="" />;
}
