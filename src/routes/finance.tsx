import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Info, MessageCircle } from "lucide-react";
import { SampleBadge } from "@/components/app/SchemeCard";
import { useGuard } from "@/hooks/use-guard";
import { useLang, useT, type Lang } from "@/lib/i18n";

export const Route = createFileRoute("/finance")({
  head: () => ({
    meta: [
      { title: "Savings & investment guide – Ungal Nanban AI" },
      { name: "description", content: "PPF, NSC, Post Office schemes, Sukanya Samriddhi and SCSS explained simply." },
      { property: "og:title", content: "Government savings guide – Ungal Nanban AI" },
      { property: "og:description", content: "Understand government-backed savings in simple words." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Finance,
});

type Row = { name: Record<Lang, string>; gov: boolean; who: Record<Lang, string>; period: Record<Lang, string>; liquidity: Record<Lang, string>; risk: Record<Lang, string>; url: string };
// Terms summarised from published scheme rules; rates intentionally not shown (they change quarterly).
const rows: Row[] = [
  { name: { en: "Public Provident Fund (PPF)", ta: "பொது வருங்கால வைப்பு நிதி (PPF)" }, gov: true, who: { en: "Resident individuals", ta: "இந்தியாவில் வசிக்கும் தனிநபர்கள்" }, period: { en: "15 years (can be extended)", ta: "15 ஆண்டுகள் (நீட்டிக்கலாம்)" }, liquidity: { en: "Partial withdrawal only under rules", ta: "விதிகளின்படி மட்டும் பகுதி எடுப்பு" }, risk: { en: "Very low – government-backed", ta: "மிகக் குறைவு – அரசு ஆதரவு" }, url: "https://www.nsiindia.gov.in" },
  { name: { en: "National Savings Certificate (NSC)", ta: "தேசிய சேமிப்புச் சான்றிதழ் (NSC)" }, gov: true, who: { en: "Resident individuals", ta: "இந்தியாவில் வசிக்கும் தனிநபர்கள்" }, period: { en: "5 years", ta: "5 ஆண்டுகள்" }, liquidity: { en: "Early closure only in special cases", ta: "சிறப்பு சூழலில் மட்டும் முன்கூட்டியே மூடலாம்" }, risk: { en: "Very low – government-backed", ta: "மிகக் குறைவு – அரசு ஆதரவு" }, url: "https://www.indiapost.gov.in" },
  { name: { en: "Post Office Savings & Recurring Deposit", ta: "அஞ்சலக சேமிப்பு மற்றும் தொடர் வைப்பு" }, gov: true, who: { en: "Anyone with a Post Office account", ta: "அஞ்சலகக் கணக்கு உள்ள யாரும்" }, period: { en: "Savings: no fixed period; RD: 5 years", ta: "சேமிப்பு: காலவரம்பு இல்லை; RD: 5 ஆண்டுகள்" }, liquidity: { en: "Savings: anytime; RD: rules apply", ta: "சேமிப்பு: எப்போதும்; RD: விதிகள் உண்டு" }, risk: { en: "Very low – government-backed", ta: "மிகக் குறைவு – அரசு ஆதரவு" }, url: "https://www.indiapost.gov.in" },
  { name: { en: "Sukanya Samriddhi Account", ta: "செல்வமகள் சேமிப்புத் திட்டம்" }, gov: true, who: { en: "Parents of a girl child under 10", ta: "10 வயதுக்குட்பட்ட பெண் குழந்தையின் பெற்றோர்" }, period: { en: "Until 21 years from opening", ta: "தொடங்கியதிலிருந்து 21 ஆண்டுகள் வரை" }, liquidity: { en: "Partial withdrawal for education after 18", ta: "18 வயதுக்குப் பின் கல்விக்காகப் பகுதி எடுப்பு" }, risk: { en: "Very low – government-backed", ta: "மிகக் குறைவு – அரசு ஆதரவு" }, url: "https://www.nsiindia.gov.in" },
  { name: { en: "Senior Citizens' Savings Scheme (SCSS)", ta: "மூத்த குடிமக்கள் சேமிப்புத் திட்டம் (SCSS)" }, gov: true, who: { en: "Age 60 and above (some retirees earlier)", ta: "60 வயது மற்றும் அதற்கு மேல்" }, period: { en: "5 years (can be extended)", ta: "5 ஆண்டுகள் (நீட்டிக்கலாம்)" }, liquidity: { en: "Early closure with a deduction", ta: "கழிவுடன் முன்கூட்டியே மூடலாம்" }, risk: { en: "Very low – government-backed", ta: "மிகக் குறைவு – அரசு ஆதரவு" }, url: "https://www.nsiindia.gov.in" },
  { name: { en: "Bank Fixed / Recurring Deposit", ta: "வங்கி நிலை / தொடர் வைப்பு" }, gov: false, who: { en: "Anyone with a bank account", ta: "வங்கிக் கணக்கு உள்ள யாரும்" }, period: { en: "You choose (months to years)", ta: "நீங்கள் தேர்வு செய்யலாம்" }, liquidity: { en: "Early withdrawal usually with a penalty", ta: "முன்கூட்டியே எடுத்தால் பொதுவாக அபராதம்" }, risk: { en: "Low – deposit insurance up to the DICGC limit", ta: "குறைவு – DICGC வரம்பு வரை காப்பீடு" }, url: "https://www.dicgc.org.in" },
];

function Finance() {
  const ready = useGuard();
  const t = useT();
  const lang = useLang();
  if (!ready) return null;
  return (
    <div className="min-h-screen bg-gradient-soft">
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Link to="/home" className="flex w-fit items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="size-4" />{t("home")}</Link>
        <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{t("financeTitle")}</h1>
        <p className="mt-3 rounded-3xl bg-card p-5 text-sm shadow-soft">{t("financeIntro")}</p>
        <p className="mt-3 flex gap-2 text-xs text-muted-foreground"><Info className="size-4 shrink-0" />{t("noAdvice")}</p>
        <div className="mt-3"><SampleBadge /></div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {rows.map((r, i) => (
            <article key={r.name.en} className={`rounded-3xl p-5 shadow-soft ${i % 2 ? "bg-lavender-surface" : "bg-pink-surface"}`}>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${r.gov ? "bg-card text-success" : "bg-card text-muted-foreground"}`}>{r.gov ? t("govBacked") : t("generalCompare")}</span>
              <h2 className="mt-3 text-lg font-semibold">{r.name[lang]}</h2>
              <dl className="mt-3 grid gap-2 rounded-2xl bg-card p-4 text-sm">
                {([["whoFor", r.who], ["lockIn", r.period], ["liquidity", r.liquidity], ["risk", r.risk]] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-xs font-semibold text-primary">{t(k)}</dt><dd>{v[lang]}</dd></div>
                ))}
              </dl>
              <a href={r.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">{t("officialSite")}<ExternalLink className="size-4" /></a>
            </article>
          ))}
        </div>
        <Link
  to="/chat/$category"
  params={{ category: "investment" }}
  search={{ scheme: undefined, c: undefined }}
  className="mt-8 flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-primary font-semibold text-primary-foreground shadow-soft"
>
  <MessageCircle className="size-5" />
  {t("askAssistant")}
</Link>
      </main>
    </div>
  );
}
