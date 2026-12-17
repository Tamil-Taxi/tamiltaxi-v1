import type { Metadata } from "next";

import { ManualGuide } from "@/components/manual-guide";
import { getManualGuide } from "@/lib/manual";
import { openGraphBase } from "@/lib/site";

const guide = getManualGuide("raise-a-ticket");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.summary,
  alternates: { canonical: guide.href },
  openGraph: { ...openGraphBase, url: guide.href },
};

export default function RaiseATicketManualPage() {
  return <ManualGuide guide={guide} />;
}
