import { ArrowRight, BookOpen, LifeBuoy, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Phone } from "@/components/phone";
import { PlayButton } from "@/components/play-button";
import { manualGuides } from "@/lib/manual";
import { openGraphBase, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "App user manual",
  description:
    "Step-by-step illustrated guides for Tamil Taxi: how to book a trip, accept trips as a driver, and raise a support ticket.",
  alternates: { canonical: "/manual/" },
  openGraph: { ...openGraphBase, url: "/manual/" },
};

export default function ManualHubPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div
          className="pointer-events-none absolute -top-40 right-0 size-[36rem] rounded-full bg-coral-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-18 lg:pb-20">
          <div className="max-w-3xl animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium">
              <BookOpen className="size-4 text-coral-500" aria-hidden="true" />
              App user manual
            </p>
            <h1 className="mt-6 font-heading text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              Step-by-step guides for riders and drivers
            </h1>
            <p className="mt-5 text-lg text-pretty text-white/75">
              Walk through every screen in Tamil Taxi and Tamil Taxi Driver — from booking a ride with a locked fare to
              accepting trips and raising a support ticket.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PlayButton app="rider" />
              <PlayButton app="driver" variant="outline" />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="guides-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="guides-title" className="font-heading text-3xl font-semibold tracking-tight">
            Pick a guide
          </h2>
          <p className="mt-3 text-base text-navy-500 sm:text-lg">
            Every guide follows real screenshots from the latest apps step by step.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {manualGuides.map((guide) => {
            const Icon = guide.icon;
            return (
              <Link
                key={guide.slug}
                href={guide.href}
                className="group flex flex-col justify-between rounded-3xl bg-white p-6 ring-1 ring-divider transition hover:-translate-y-0.5 hover:ring-coral-300"
              >
                <div>
                  <div className="flex justify-center rounded-2xl bg-page px-6 pt-6 pb-4 ring-1 ring-divider">
                    <Phone
                      src={guide.previewScreen}
                      alt={guide.previewAlt}
                      className="w-44 transition duration-300 group-hover:-translate-y-1 sm:w-48"
                      eager
                    />
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-2 text-xs font-semibold tracking-wide text-coral-600 uppercase">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="size-3.5" aria-hidden="true" />
                      {guide.appLabel}
                    </span>
                    <span className="rounded-full bg-coral-50 px-2.5 py-0.5 text-coral-600">
                      {guide.steps.length} steps
                    </span>
                  </div>

                  <h3 className="mt-3 font-heading text-xl font-semibold tracking-tight group-hover:text-coral-600">
                    {guide.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy-500">{guide.summary}</p>
                </div>

                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-coral-600">
                  Read guide
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-t border-divider bg-page">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-6 rounded-3xl bg-white p-6 ring-1 ring-divider sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-coral-600 uppercase">
                <LifeBuoy className="size-3.5" aria-hidden="true" />
                Need help with a trip?
              </p>
              <h2 className="mt-2 font-heading text-2xl font-semibold tracking-tight">
                Raise a ticket inside the app or write to us
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-500">
                Tap Help &amp; support in either app to track open issues and share trip details, or write to{" "}
                <a href={`mailto:${site.email}`} className="font-medium text-coral-600 hover:underline">
                  {site.email}
                </a>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/manual/raise-a-ticket/"
                className="inline-flex items-center gap-2 rounded-full bg-coral-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-coral-500"
              >
                <LifeBuoy className="size-4" aria-hidden="true" />
                How to raise a ticket
              </Link>
              <a
                href={`mailto:${site.email}`}
                className="inline-flex items-center gap-2 rounded-full bg-page px-5 py-2.5 text-sm font-semibold text-navy-900 ring-1 ring-divider transition hover:ring-coral-300"
              >
                <Mail className="size-4 text-coral-600" aria-hidden="true" />
                Email support
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
