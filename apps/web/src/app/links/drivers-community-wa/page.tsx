import type { Metadata } from "next";

import { Logo } from "@/components/logo";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "WhatsApp channel for drivers",
  description: `Follow the ${site.name} WhatsApp channel for drivers: news and updates.`,
  robots: { index: false },
};

/**
 * Opens our WhatsApp channel by itself: the button in the WhatsApp message to approved drivers comes here. A meta
 * refresh, as the site is a static export with no server to redirect; the button is for a browser that doesn't follow it.
 */
export default function DriversCommunityPage() {
  return (
    <section className="flex min-h-dvh flex-col items-center justify-center bg-navy-950 px-5 py-10 text-center text-white">
      <meta httpEquiv="refresh" content={`0;url=${site.whatsappChannel}`} />
      <span className="rounded-3xl bg-white p-3">
        <Logo alt="" className="h-20" preload />
      </span>
      <h1 lang="ta" className="mt-6 font-tamil text-xl font-bold">
        Tamil Taxi WhatsApp channel திறக்கிறது…
      </h1>
      <a
        href={site.whatsappChannel}
        className="mt-6 rounded-full bg-coral-600 px-7 py-3.5 font-heading font-semibold transition hover:bg-coral-700"
      >
        Open WhatsApp channel
      </a>
      <p className="mt-10 max-w-sm text-xs text-white/50">{site.independence}</p>
    </section>
  );
}
