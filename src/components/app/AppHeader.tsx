import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Menu, MessageSquarePlus, Search, UserRound, X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { CATEGORY_IDS, categoryTitle, useLang, useT } from "@/lib/i18n";
import { useAppState } from "@/lib/store";
import { searchSchemes } from "@/lib/schemes";
import { categoryIcon } from "./category-meta";
import { Logo } from "./Logo";

export function AppHeader({ showSearch = true }: { showSearch?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const conversations = useAppState((s) => s.conversations);
  const navigate = useNavigate();
  const results = searchSchemes(q);
  const fmt = new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short" });

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:gap-4 sm:px-6">
        <button aria-label={t("menu")} onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-full bg-card shadow-soft transition hover:bg-accent">
          <Menu className="size-5 text-primary" />
        </button>

        {showSearch ? (
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-11 w-full rounded-full border border-input bg-card pl-11 pr-4 text-sm shadow-soft outline-hidden focus:ring-3 focus:ring-ring/40"
            />
            {q.trim().length >= 2 && (
              <div className="absolute inset-x-0 top-13 max-h-96 overflow-auto rounded-2xl border border-border bg-popover p-2 shadow-soft">
                {results.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">{t("noResults")}</p>
                ) : (
                  results.map((r) => (
                    <Link key={r.id} to="/scheme/$id" params={{ id: r.id }} onClick={() => setQ("")} className="block rounded-xl p-3 hover:bg-accent">
                      <p className="text-sm font-semibold">{r.name[lang]}</p>
                      <p className="line-clamp-1 text-xs text-muted-foreground">{r.purpose[lang]}</p>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <Link to="/home" className="flex min-w-0 items-center justify-center gap-2">
            <Logo size={32} />
            <span className="truncate font-semibold">{t("appName")}</span>
          </Link>
        )}

        <Link to="/profile" aria-label={t("profile")} className="grid size-11 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft">
          <UserRound className="size-5" />
        </Link>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-80 flex-col gap-0 p-0 [&>button]:hidden">
          <div className="flex items-center justify-between bg-gradient-soft p-4">
            <div className="flex items-center gap-2">
              <Logo size={32} />
              <SheetTitle>{t("chatHistory")}</SheetTitle>
            </div>
            <button onClick={() => setOpen(false)} aria-label={t("close")} className="grid size-9 place-items-center rounded-full hover:bg-card">
              <X className="size-5" />
            </button>
          </div>
          <SheetDescription className="sr-only">{t("chatHistory")}</SheetDescription>
          <div className="border-b border-border p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><MessageSquarePlus className="size-4 text-primary" />{t("newConversation")}</p>
            <p className="mb-2 text-xs text-muted-foreground">{t("pickCategory")}</p>
            <div className="grid gap-1">
              {CATEGORY_IDS.map((c) => {
                const Icon = categoryIcon[c];
                return (
                  <button
                    key={c}
                    onClick={() => {
                      navigate({
                        to: "/chat/$category",
                        params: { category: c },
                        search: { scheme: undefined, c: undefined },
                      });
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-xl p-2 text-left hover:bg-card"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate">{categoryTitle(c, lang)}</span>
                  </button>
                );
              })}
            </div>const Icon = categoryIcon[c.category];
          </div>
          <div className="flex-1 overflow-auto p-4">
            {conversations.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noConversations")}</p>
            ) : (
              <ul className="grid gap-2">
                {[...conversations].sort((a, b) => b.createdAt - a.createdAt).map((c) => {
                  const Icon = categoryIcon[c.category];
                  const first = c.messages.find((m) => m.role === "user")?.text;
                  return (
                    <li key={c.id}>
                      <Link
                        to="/chat/$category" params={{ category: c.category }} search={{ scheme: undefined, c: c.id }}onClick={() => setOpen(false)}className="flex gap-3 rounded-2xl bg-card p-3 shadow-soft hover:bg-accent">
                        <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{first ?? categoryTitle(c.category, lang)}</span>
                          <span className="block truncate text-xs text-muted-foreground">{categoryTitle(c.category, lang)} · {fmt.format(c.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
