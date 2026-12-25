import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, ExternalLink } from "lucide-react";
import { type Scheme } from "@/lib/schemes";
import { useLang, useT } from "@/lib/i18n";
import { setState, useAppState } from "@/lib/store";
import { checkedDate, verifiedOfficialUrl } from "@/lib/scheme-trust";

export function toggleSaved(id: string) {
  setState((s) => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [...s.saved, id] }));
}

export function SampleBadge() { return null; }

export function SchemeCard({ scheme, index }: { scheme: Scheme; index: number }) {
  const t = useT();
  const lang = useLang();
  const officialUrl = verifiedOfficialUrl(scheme.url, scheme.verification);
  const saved = useAppState((s) => s.saved.includes(scheme.id));
  const row = (label: string, value: string) => (
    <div><dt className="text-xs font-semibold text-primary">{label}</dt><dd className="text-sm">{value}</dd></div>
  );
  return (
    <article className={`rounded-3xl p-5 shadow-soft ${index % 2 ? "bg-lavender-surface" : "bg-pink-surface"}`}>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <SampleBadge />
          <h3 className="mt-2 text-lg font-semibold leading-snug">{scheme.name[lang]}</h3>
        </div>
        <button onClick={() => toggleSaved(scheme.id)} aria-label={saved ? t("savedOpportunity") : t("saveOpportunity")} className="grid size-10 shrink-0 place-items-center rounded-full bg-card">
          {saved ? <BookmarkCheck className="size-5 text-primary" /> : <Bookmark className="size-5 text-muted-foreground" />}
        </button>
      </div>
      <dl className="grid gap-3 rounded-2xl bg-card p-4">
        {row(t("purpose"), scheme.purpose[lang])}
        {row(t("benefits"), scheme.benefits[lang].join(" · "))}
        {row(t("eligibility"), scheme.eligibility[lang].join(" · "))}
        {row(t("documents"), scheme.documentChecklist[lang].join(" · "))}
        {row(t("deadline"), scheme.deadline.text[lang])}
        {row(t("department"), scheme.department[lang])}
        {row(t("lastChecked"), checkedDate(scheme.verification, lang) ?? (lang === "ta" ? "ஆதாரத்தை வெற்றிகரமாகச் சரிபார்க்க முடியவில்லை" : "Source check unsuccessful"))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/scheme/$id" params={{ id: scheme.id }} className="rounded-full bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft">{t("viewDetails")}</Link>
        {officialUrl ? <a href={officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-card px-5 py-2.5 text-sm font-medium">{t("officialSite")}<ExternalLink className="size-4" /></a> : <p className="text-sm text-muted-foreground">{lang === "ta" ? "அதிகாரப்பூர்வ இணையதள இணைப்பை உறுதி செய்ய முடியவில்லை" : "Official website link could not be verified"}</p>}
        <Link to="/chat/$category"params={{ category: scheme.category }}search={{ scheme: scheme.id, c: undefined }}className="rounded-full bg-card px-5 py-2.5 text-sm font-medium"
>
{t("askAssistant")}
</Link>
      </div>
    </article>
  );
}
