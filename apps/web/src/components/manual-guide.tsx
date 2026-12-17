import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";

import { Phone } from "@/components/phone";
import { PlayButton } from "@/components/play-button";
import { manualGuides, type ManualGuideData } from "@/lib/manual";
import { site } from "@/lib/site";

/** Shared layout for /manual/<slug>/ pages: hero with step pills, step-by-step screenshots, and footer links. */
export function ManualGuide({ guide }: { guide: ManualGuideData }) {
  const Icon = guide.icon;
  const others = manualGuides.filter((g) => g.slug !== guide.slug);

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div
          className="pointer-events-none absolute -top-40 right-0 size-[36rem] rounded-full bg-coral-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 lg:pt-14 lg:pb-18">
          <Link
            href="/manual/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-white"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            App user manual
          </Link>
          <div className="mt-6 max-w-3xl animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium">
              <Icon className="size-4 text-coral-500" aria-hidden="true" />
              {guide.appLabel}
            </p>
            <h1 className="mt-5 font-heading text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              {guide.title}
            </h1>
            <p className="mt-5 text-lg text-pretty text-white/75">{guide.intro}</p>
            <nav aria-label="Steps in this guide" className="mt-8">
              <ol className="flex flex-wrap gap-2">
                {guide.steps.map((step, i) => (
                  <li key={step.title}>
                    <a
                      href={`#step-${i + 1}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sm text-white/85 ring-1 ring-white/15 transition hover:bg-white/20 hover:text-white"
                    >
                      <span className="font-semibold text-coral-300">{i + 1}.</span>
                      <span>{step.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
      </section>

      <section aria-label="Step-by-step instructions" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
        <ol className="space-y-16 sm:space-y-24">
          {guide.steps.map((step, i) => (
            <li
              key={step.title}
              id={`step-${i + 1}`}
              className="grid scroll-mt-24 items-center gap-8 md:grid-cols-2 md:gap-12"
            >
              <div className={i % 2 === 1 ? "md:order-last" : ""}>
                <p className="inline-flex items-center rounded-full bg-coral-50 px-3 py-1 text-xs font-semibold tracking-wide text-coral-600 uppercase">
                  Step {i + 1} of {guide.steps.length}
                </p>
                <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                  {step.title}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-pretty text-navy-700 sm:text-lg">{step.body}</p>
                {step.tip ? (
                  <div className="mt-5 flex gap-3 rounded-2xl bg-page p-4 ring-1 ring-divider">
                    <Lightbulb className="mt-0.5 size-5 shrink-0 text-coral-600" aria-hidden="true" />
                    <p className="text-sm leading-relaxed text-navy-700">{step.tip}</p>
                  </div>
                ) : null}
              </div>
              <div className="flex justify-center rounded-3xl bg-page px-6 py-8 ring-1 ring-divider">
                <Phone src={step.screen} alt={step.alt} className="w-56 sm:w-64" eager={i === 0} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-divider bg-page">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">More guides</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {others.map((other) => {
              const OtherIcon = other.icon;
              return (
                <Link
                  key={other.slug}
                  href={other.href}
                  className="group flex items-start justify-between gap-4 rounded-2xl bg-white p-6 ring-1 ring-divider transition hover:-translate-y-0.5 hover:ring-coral-300"
                >
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-coral-600 uppercase">
                      <OtherIcon className="size-3.5" aria-hidden="true" />
                      {other.appLabel}
                    </p>
                    <h3 className="mt-2 font-heading text-lg font-semibold group-hover:text-coral-600">{other.title}</h3>
                    <p className="mt-1 text-sm text-navy-500">{other.summary}</p>
                  </div>
                  <ArrowRight className="mt-1 size-5 shrink-0 text-coral-600" aria-hidden="true" />
                </Link>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col gap-5 rounded-3xl bg-navy-950 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="font-heading text-xl font-semibold">Ready to try it?</h2>
              <p className="mt-1 text-sm text-white/75">
                Get the Tamil Taxi apps on Google Play, or write to {site.email} if you need help.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(guide.appKey === "rider" || guide.appKey === "both") && <PlayButton app="rider" />}
              {(guide.appKey === "driver" || guide.appKey === "both") && (
                <PlayButton app="driver" variant={guide.appKey === "both" ? "outline" : "primary"} />
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
