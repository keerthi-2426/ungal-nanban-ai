import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink, MessageCircle } from "lucide-react";
import { SampleBadge, toggleSaved } from "@/components/app/SchemeCard";
import { useGuard } from "@/hooks/use-guard";
import { categoryTitle, useLang, useT } from "@/lib/i18n";
import { getScheme } from "@/lib/schemes";
import { useAppState } from "@/lib/store";
import { checkedDate, verifiedOfficialUrl } from "@/lib/scheme-trust";
import { useSpeechOutput } from "@/hooks/use-speech";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/scheme/$id")({
  loader: ({ params }) => {
    const s = getScheme(params.id);
    if (!s) throw notFound();
    return { id: s.id, name: s.name.en };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} – Ungal Nanban AI` : "Scheme – Ungal Nanban AI" },
      { name: "description", content: "Eligibility, documents and step-by-step application guidance." },
      { property: "og:title", content: loaderData?.name ?? "Scheme" },
      { property: "og:description", content: "How to apply, explained simply." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => <p className="p-8 text-center">Scheme not found / திட்டம் கிடைக்கவில்லை</p>,
  errorComponent: () => <p className="p-8 text-center">Something went wrong.</p>,
  component: Detail,
});

function Detail() {
  const ready = useGuard();
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const voice = useSpeechOutput(lang);
  const { id } = Route.useLoaderData();
  const saved = useAppState((s) => s.saved.includes(id));
  const s = getScheme(id);
  useEffect(() => {
    if (ready && s) voice.speak(`${s.name[lang]}. ${s.overview[lang]} ${s.benefits[lang].join(". ")} ${s.steps[lang].join(". ")}`);
    // Each scheme/language is announced once on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id, lang]);
  if (!ready || !s) return null;
  const officialUrl = verifiedOfficialUrl(s.url, s.verification);
  const sec = (n: number, title: string, body: React.ReactNode, tone = "bg-card") => (
    <section className={`rounded-3xl p-5 shadow-soft ${tone}`}>
      <h2 className="mb-2 flex items-center gap-2 font-semibold"><span className="grid size-7 place-items-center rounded-full bg-gradient-primary text-xs text-primary-foreground">{n}</span>{title}</h2>
      {body}
    </section>
  );
  const list = (items: readonly string[], ordered = false) => {
    const Tag = ordered ? "ol" : "ul";
    return <Tag className={`grid gap-1.5 pl-5 text-sm ${ordered ? "list-decimal" : "list-disc"}`}>{items.map((x) => <li key={x}>{x}</li>)}</Tag>;
  };
  return (
    <div className="min-h-screen bg-gradient-soft">
      <main className="mx-auto grid max-w-3xl gap-4 px-4 py-6">
        <button onClick={() => router.history.back()} className="flex w-fit items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="size-4" />{t("back")}</button>
        <div>
          <SampleBadge />
          <p className="mt-3 text-sm text-primary">{categoryTitle(s.category, lang)}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{s.name[lang]}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => toggleSaved(s.id)} className="inline-flex items-center gap-2 rounded-full bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft">
            {saved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}{saved ? t("savedOpportunity") : t("saveOpportunity")}
          </button>
          <Link
  to="/chat/$category"
  params={{ category: s.category }}
  search={{ scheme: s.id, c: undefined }}
  className="inline-flex items-center gap-2 rounded-full bg-card px-5 py-2.5 text-sm font-medium shadow-soft"
>
  <MessageCircle className="size-4" />
  {t("askAssistant")}
</Link>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="status">
          <Button variant="secondary" onClick={() => voice.speak(`${s.name[lang]}. ${s.overview[lang]} ${s.steps[lang].join(". ")}`)}>{t("replay")}</Button>
          <Button variant="ghost" onClick={voice.paused ? voice.resume : voice.pause}>{voice.paused ? t("resume") : t("pause")}</Button>
          <Button variant="ghost" onClick={voice.stop}>{t("stop")}</Button>
          {(voice.loading || voice.speaking) && <span className="text-sm text-primary">{voice.loading ? t("processing") : t("speaking")}</span>}
          {voice.error && <p className="text-sm text-destructive">{lang === "ta" ? "குரல் கிடைக்கவில்லை. மீண்டும் கேள் என்பதைத் தொடவும்; உரையைப் படிக்கலாம்." : "Audio unavailable or blocked. Tap Replay to try again; the text remains available."}</p>}
        </div>
        {sec(1, t("whatOffers"), <p className="text-sm">{s.overview[lang]}</p>, "bg-pink-surface")}
        {sec(2, t("eligibility"), <><p className="mb-2 text-xs text-muted-foreground">{t("resultsNote")}</p>{list(s.eligibility[lang])}</>)}
        {sec(3, `${t("benefits")} / ${t("limitations")}`, <div className="grid gap-3 sm:grid-cols-2"><div><p className="mb-1 text-xs font-semibold text-success">{t("benefits")}</p>{list(s.benefits[lang])}</div><div><p className="mb-1 text-xs font-semibold text-destructive">{t("limitations")}</p>{list(s.limitations[lang])}</div></div>, "bg-lavender-surface")}
        {sec(4, t("documents"), list(s.documentChecklist[lang]))}
        {sec(5, t("howToApply"), list(s.steps[lang], true), "bg-pink-surface")}
        {sec(6, t("officialSite"), officialUrl ? <a href={officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-sm font-medium text-primary underline">{s.url}<ExternalLink className="size-4 shrink-0" /></a> : <p className="text-sm">{lang === "ta" ? "அதிகாரப்பூர்வ இணையதள இணைப்பை உறுதி செய்ய முடியவில்லை" : "Official website link could not be verified"}</p>)}
        {sec(7, t("department"), <p className="text-sm">{s.department[lang]}<span className="mt-1 block text-xs text-muted-foreground">{t("deadline")}: {s.deadline.text[lang]} · {t("lastChecked")}: {checkedDate(s.verification, lang) ?? (lang === "ta" ? "ஆதாரச் சரிபார்ப்பு வெற்றியடையவில்லை" : "Source check unsuccessful")}</span></p>, "bg-lavender-surface")}
        {([
          [lang === "ta" ? "யார் விண்ணப்பிக்கலாம்" : "Who should apply", s.whoShouldApply],
          [lang === "ta" ? "ஆன்லைன் விண்ணப்பம்" : "Online application", s.online],
          [lang === "ta" ? "நேரடி விண்ணப்பம்" : "Offline application", s.offline],
          [lang === "ta" ? "விண்ணப்ப மொழி" : "Application language", s.applicationLanguage],
          [lang === "ta" ? "விண்ணப்ப நிலை" : "Application status", s.status],
          [lang === "ta" ? "முன்னெச்சரிக்கைகள்" : "Important precautions", s.precautions],
          [lang === "ta" ? "அதிகாரப்பூர்வ தொடர்பு" : "Official contact", s.contact],
          [lang === "ta" ? "ஆதாரத் தகவல்" : "Source information", s.verification.note],
        ] as const).map(([title, value], i) => sec(i + 8, title, <><p className="text-sm">{value[lang]}</p><Button variant="ghost" size="sm" onClick={() => voice.speak(value[lang])}>{t("replay")}</Button></>))}
        {(s.category === "investment" || s.category === "business" || s.id === "kcc") && sec(16, lang === "ta" ? "நிதி விதிகள்" : "Financial conditions", <p className="text-sm">{s.financial[lang]}</p>)}
      </main>
    </div>
  );
}
