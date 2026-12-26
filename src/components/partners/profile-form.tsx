"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Save } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Chip, inputClass } from "@/components/wizard/controls";
import { genders, hasContact, MIN_AGE, type Gender } from "@/lib/partners/schema";
import { isError, partnersApi } from "./api";

const LANGS = ["he", "en", "ar", "ru", "es", "fr", "de", "it", "pt", "ja", "zh", "hi"] as const;

/**
 * The partner profile: what other travellers see (display name, age, gender, languages, a few
 * words). The first time it also asks to accept the rules. Birth year proves 18+ only roughly;
 * the rules page says so.
 */
export function PartnerProfileForm({ onSaved, first = false }: { onSaved?: () => void; first?: boolean }) {
  const t = useTranslations("partners.profile");
  const tp = useTranslations("partners");
  const id = useId();
  const [form, setForm] = useState({ displayName: "", birthYear: "", gender: "undisclosed" as Gender, languages: ["he"] as string[], bio: "", acceptRules: false });
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error" | "minor">("idle");
  const thisYear = new Date().getUTCFullYear();

  useEffect(() => {
    void partnersApi.profile().then((r) => {
      if (isError(r)) return;
      if (r.profile) {
        setForm({ displayName: r.profile.displayName, birthYear: String(r.profile.birthYear), gender: r.profile.gender, languages: r.profile.languages, bio: r.profile.bio, acceptRules: true });
      } else if (r.name) {
        setForm((f) => ({ ...f, displayName: r.name!.split(" ")[0] ?? "" }));
      }
    });
  }, []);

  const year = Number(form.birthYear);
  const contact = hasContact(form.displayName) || hasContact(form.bio);
  const tooYoung = form.birthYear.length === 4 && thisYear - year - 1 < MIN_AGE;
  const valid = form.displayName.trim().length >= 2 && form.birthYear.length === 4 && !tooYoung && form.languages.length > 0 && form.acceptRules && !contact;

  async function save() {
    setState("saving");
    const r = await partnersApi.saveProfile({ ...form, birthYear: year, bio: form.bio.trim() });
    if (isError(r)) {
      setState(r.error === "minor" ? "minor" : "error");
      return;
    }
    setState("saved");
    onSaved?.();
  }

  const toggleLang = (l: string) => setForm((f) => ({ ...f, languages: f.languages.includes(l) ? f.languages.filter((x) => x !== l) : [...f.languages, l] }));

  return (
    <form
      className="space-y-5 rounded-md border bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void save();
      }}
    >
      <div>
        <h2 className="text-lg font-semibold">{first ? t("firstTitle") : t("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("displayName")}</span>
        <input className={inputClass} value={form.displayName} maxLength={40} onChange={(e) => setForm({ ...form, displayName: e.target.value })} autoComplete="nickname" />
        <span className="block text-xs text-muted-foreground">{t("displayNameHint")}</span>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("birthYear")}</span>
        <input className={inputClass} inputMode="numeric" value={form.birthYear} maxLength={4} onChange={(e) => setForm({ ...form, birthYear: e.target.value.replace(/\D/g, "") })} aria-describedby={`${id}-age`} />
        <span id={`${id}-age`} className={`block text-xs ${tooYoung ? "text-destructive" : "text-muted-foreground"}`}>
          {tooYoung ? t("tooYoung") : t("birthYearHint")}
        </span>
      </label>
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">{t("gender")}</legend>
        <div className="flex flex-wrap gap-2">
          {genders.map((g) => (
            <Chip key={g} selected={form.gender === g} onToggle={() => setForm({ ...form, gender: g })}>
              {tp(`genders.${g}`)}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t("genderHint")}</p>
      </fieldset>
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">{t("languages")}</legend>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <Chip key={l} selected={form.languages.includes(l)} onToggle={() => toggleLang(l)}>
              {tp(`langs.${l}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("bio")}</span>
        <textarea className={`${inputClass} min-h-24`} value={form.bio} maxLength={500} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder={t("bioPlaceholder")} />
        <span className={`block text-xs ${contact ? "text-destructive" : "text-muted-foreground"}`}>{contact ? tp("contact") : t("bioHint")}</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 size-4" checked={form.acceptRules} onChange={(e) => setForm({ ...form, acceptRules: e.target.checked })} />
        <span>
          {t.rich("acceptRules", { link: (chunks) => <Link href="/partners/safety" className="text-primary underline underline-offset-2">{chunks}</Link> })}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!valid || state === "saving"}>
          <Save aria-hidden />
          {state === "saving" ? t("saving") : t("save")}
        </Button>
        <span role="status" className="text-sm">
          {state === "saved" && t("saved")}
          {state === "error" && <span className="text-destructive">{t("error")}</span>}
          {state === "minor" && <span className="text-destructive">{t("tooYoung")}</span>}
        </span>
      </div>
    </form>
  );
}
