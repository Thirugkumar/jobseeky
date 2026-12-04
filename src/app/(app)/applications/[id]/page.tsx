import { Suspense } from "react";
import { ApplicationDetail } from "./ApplicationDetail";

export default function ApplicationPage({ params }: PageProps<"/applications/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-2">Loading…</p>}>
      <ApplicationDetail params={params} />
    </Suspense>
  );
}
