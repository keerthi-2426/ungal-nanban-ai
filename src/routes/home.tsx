import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Landmark, Mic } from "lucide-react";
import { AppHeader } from "@/components/app/AppHeader";
import { categoryIcon } from "@/components/app/category-meta";
import { useGuard } from "@/hooks/use-guard";
import { CATEGORY_IDS, categoryText, useLang, useT } from "@/lib/i18n";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "Home – Ungal Nanban AI" },
      { name: "description", content: "Pick a category and talk to Ungal Nanban AI about schemes, scholarships and loans." },
      { property: "og:title", content: "Home – Ungal Nanban AI" },
      { property: "og:description", content: "Scholarships, savings, business, single parent and farmer support." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const ready = useGuard();
  const t = useT();
  const lang = useLang();
  const name = useAppState((s) => s.user?.name);
  if (!ready) return null;
  return (
    <div className="min-h-screen bg-gradient-soft">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <section className="rounded-[2rem] bg-card p-6 shadow-soft sm:p-10">
          <p className="text-sm font-medium text-primary">{name}</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-4xl">{t("welcome")}</h1>
          <p className="mt-1 text-lg text-primary sm:text-2xl">{t("howHelp")}</p>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">{t("homeDesc")}</p>
        </section>

        <h2 className="mb-4 mt-10 text-xl font-semibold">{t("categories")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {CATEGORY_IDS.map((c, i) => {
            const Icon = categoryIcon[c];
            const [title, desc] = categoryText[c][lang];
            return (
              <Link
  key={c}
  to="/chat/$category"
  params={{ category: c }}
  search={{ scheme: undefined, c: undefined }}
                className={`group flex flex-col rounded-3xl p-4 shadow-soft transition hover:-translate-y-1 sm:p-6 ${i % 2 ? "bg-lavender-surface" : "bg-pink-surface"}`}>
                <span className="grid size-12 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground sm:size-16"><Icon className="size-6 sm:size-8" /></span>
                <h3 className="mt-4 text-base font-semibold leading-snug sm:text-lg">{title}</h3>
                <p className="mt-1 line-clamp-4 text-xs text-muted-foreground sm:text-sm">{desc}</p>
                <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-medium text-primary"><Mic className="size-4" /><ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
              </Link>
            );
          })}
          <Link to="/finance" className="flex flex-col rounded-3xl border-2 border-dashed border-primary/30 bg-card p-4 shadow-soft transition hover:-translate-y-1 sm:p-6">
            <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-primary sm:size-16"><Landmark className="size-6 sm:size-8" /></span>
            <h3 className="mt-4 text-base font-semibold sm:text-lg">{t("financeGuide")}</h3>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{t("financeGuideDesc")}</p>
          </Link>
        </div>
      </main>
    </div>
  );
}
