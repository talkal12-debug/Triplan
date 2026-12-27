import type { Metadata } from "next";
import { wikiThumb, type WikiImage } from "@/lib/images";
import { ogPhotoPath } from "@/lib/og-photo";

/** Open Graph locale tags (language_TERRITORY) for the UI languages. */
const OG_LOCALE: Record<string, string> = {
  he: "he_IL",
  en: "en_US",
  ar: "ar_AR",
  ru: "ru_RU",
  es: "es_ES",
  fr: "fr_FR",
  de: "de_DE",
  it: "it_IT",
  pt: "pt_BR",
  ja: "ja_JP",
  "zh-CN": "zh_CN",
  hi: "hi_IN",
};

/**
 * The preview WhatsApp, Facebook and others draw for a shared link: title, description and a photo.
 * Without `image` it points at the default card (src/app/[locale]/opengraph-image.tsx).
 * Next replaces the whole openGraph object of a parent, so every page that sets one goes through here.
 */
export function shareMeta({
  locale,
  title,
  description,
  image,
}: {
  locale: string;
  title: string;
  description?: string;
  image?: WikiImage | null;
}): Pick<Metadata, "openGraph" | "twitter"> {
  // Without a photo, the default card has to be named here: a page's openGraph replaces the parent's, file image included.
  const url = image ? ogPhotoPath(wikiThumb(image.url, 1200)) : `/${locale}/opengraph-image`;
  return {
    openGraph: {
      type: "website",
      siteName: "TripZazu",
      locale: OG_LOCALE[locale] ?? OG_LOCALE.he,
      title,
      ...(description && { description }),
      images: [{ url, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      ...(description && { description }),
      images: [url],
    },
  };
}
