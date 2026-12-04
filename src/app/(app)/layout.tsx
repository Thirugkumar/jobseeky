import { Suspense } from "react";
import Link from "next/link";
import { DataProvider } from "@/components/DataProvider";
import { Logo } from "@/components/Logo";
import { Credit } from "@/components/Credit";
import { NotificationBell } from "@/components/NotificationBell";
import { BottomTabs, BottomTabsView, TopLinks, TopLinksView } from "@/components/Nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <header className="brand-bar sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" aria-label="JobSeeky home">
            <Logo />
          </Link>
          <Suspense fallback={<TopLinksView pathname={null} />}>
            <TopLinks />
          </Suspense>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link
              href="/applications/new"
              className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              + Add job
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-6 pt-6">{children}</main>
      <footer className="mx-auto max-w-6xl border-t border-line px-4 pb-28 pt-4 md:pb-6">
        <Credit />
      </footer>
      <Suspense fallback={<BottomTabsView pathname={null} />}>
        <BottomTabs />
      </Suspense>
    </DataProvider>
  );
}
