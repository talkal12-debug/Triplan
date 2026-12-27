import type { Metadata } from "next";
import { cache } from "react";
import { shareMeta } from "@/lib/share-meta";
import { countryPhoto } from "@/lib/data/showcase";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/db";
import { countryName, getCountry } from "@/lib/data/countries";
import { tripPreferencesSchema } from "@/lib/planner/types";
import { guestPlanSchema } from "@/lib/guest/schema";
import { SharedTripView } from "@/components/trip/shared-trip-view";
import { PageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string; token: string }> };

export const dynamic = "force-dynamic";

/** One lookup per request, shared by the metadata and the page. */
const findShared = cache((token: string) => prisma.trip.findUnique({ where: { shareToken: token } }));

/** A shared trip is the link people send most: its preview names the destinations and shows the first city's photo. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, token } = await params;
  const t = await getTranslations({ locale, namespace: "shared" });
  const base: Metadata = { title: t("title"), robots: { index: false } };
  const trip = await findShared(token);
  const preferences = trip ? tripPreferencesSchema.safeParse(JSON.parse(trip.preferences)) : null;
  if (!preferences?.success) return base;
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const dests = preferences.data.destinations;
  const names = dests.map((d) => {
    const c = getCountry(d.countryCode);
    return c ? countryName(c, uiLocale) : d.countryCode;
  });
  const first = dests[0];
  const image = first ? countryPhoto(first.countryCode, first.cities[0]) : null;
  return { ...base, ...shareMeta({ locale, title: names.length ? t("by", { destinations: names.join(" · ") }) : t("title"), image }) };
}

export default async function SharePage({ params }: Props) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const trip = await findShared(token);
  if (!trip?.plan) notFound();
  const preferences = tripPreferencesSchema.safeParse(JSON.parse(trip.preferences));
  const plan = guestPlanSchema.safeParse(JSON.parse(trip.plan));
  if (!preferences.success || !plan.success) notFound();
  const destinations = preferences.data.destinations
    .map((d) => {
      const c = getCountry(d.countryCode);
      return c ? countryName(c, uiLocale) : d.countryCode;
    })
    .join(" · ");
  return (
    <PageMessages namespaces={["shared", "plan", "tools", "wizard", "trip", "journal", "collab", "chat"]}>
      <SharedTripView token={token} preferences={preferences.data} plan={plan.data} canEdit={trip.shareCanEdit} destinations={destinations} />
    </PageMessages>
  );
}
