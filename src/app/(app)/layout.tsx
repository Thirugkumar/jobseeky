import { Suspense } from "react";
import Link from "next/link";
import { DataProvider } from "@/components/DataProvider";
import { BottomTabs, BottomTabsView, TopLinks, TopLinksView } from "@/components/Nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold text-ink">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">JT</span>
            Job Tracker
          </Link>
          <Suspense fallback={<TopLinksView pathname={null} />}>
            <TopLinks />
          </Suspense>
          <Link
            href="/applications/new"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary-hover"
          >
            + Add job
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-12">{children}</main>
      <Suspense fallback={<BottomTabsView pathname={null} />}>
        <BottomTabs />
      </Suspense>
    </DataProvider>
  );
}
