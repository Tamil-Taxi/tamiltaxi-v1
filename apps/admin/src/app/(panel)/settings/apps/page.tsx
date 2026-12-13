import type { Metadata } from "next";

import { PageHeader } from "@/components/common/page";
import { adminApi } from "@/lib/api";
import { readAppReleases } from "@/lib/app-releases";

import { AppsForm } from "./apps-form";

export const metadata: Metadata = { title: "Apps · Settings" };

export default async function AppsPage() {
  const releases = readAppReleases(await adminApi.settings());
  return (
    <>
      <PageHeader
        title="Settings"
        description="The rider and driver apps on Google Play: the version that is live, and the oldest version that may still be used. Apps check at start-up; changes apply within ~15 seconds."
      />
      <AppsForm initial={releases.values} isSupported={releases.isSupported} />
    </>
  );
}
