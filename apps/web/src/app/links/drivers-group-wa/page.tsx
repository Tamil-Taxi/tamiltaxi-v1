import type { Metadata } from "next";

import { Logo } from "@/components/logo";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "WhatsApp group for drivers",
  description: `Join the ${site.name} drivers' WhatsApp group in ${site.city}: app updates and help.`,
  robots: { index: false },
};

/**
 * Opens the drivers' WhatsApp group invite by itself: the button in the WhatsApp message inviting drivers comes here,
 * as Meta refuses WhatsApp links in template buttons. A meta refresh, like /links/drivers-community-wa/.
 */
export default function DriversGroupPage() {
  return (
    <section className="flex min-h-dvh flex-col items-center justify-center bg-navy-950 px-5 py-10 text-center text-white">
      <meta httpEquiv="refresh" content={`0;url=${site.whatsappDriversGroup}`} />
      <span className="rounded-3xl bg-white p-3">
        <Logo alt="" className="h-20" preload />
      </span>
      <h1 lang="ta" className="mt-6 font-tamil text-xl font-bold">
        Tamil Taxi டிரைவர் WhatsApp group திறக்கிறது…
      </h1>
      <a
        href={site.whatsappDriversGroup}
        className="mt-6 rounded-full bg-coral-600 px-7 py-3.5 font-heading font-semibold transition hover:bg-coral-700"
      >
        Open WhatsApp group
      </a>
      <p className="mt-10 max-w-sm text-xs text-white/50">{site.independence}</p>
    </section>
  );
}
