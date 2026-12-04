"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useData } from "@/components/DataProvider";
import { ApplicationForm } from "@/components/ApplicationForm";
import { MyLinks } from "@/components/MyLinks";
import { Notice, PageHeader } from "@/components/ui";
import { emptyApplication } from "@/lib/types";
import { nowTimeStr } from "@/lib/dates";

export default function NewApplicationPage() {
  const router = useRouter();
  const { saveApplication, today, applications, settings } = useData();
  const [addAnother, setAddAnother] = useState(true);
  const [formKey, setFormKey] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);

  const appliedToday = applications.filter((a) => a.applied_date === today && a.status !== "Interested").length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Add job application"
        subtitle={`Today: ${appliedToday} of ${settings.daily_target} applications`}
        actions={
          <Link href="/applications/from-email" className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            📄 Fill from email PDF
          </Link>
        }
      />
      {saved && (
        <div className="mb-4">
          <Notice tone="ok">{saved}</Notice>
        </div>
      )}
      <div className="mb-4">
        <MyLinks compact />
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm text-ink-2">
        <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={addAnother} onChange={(e) => setAddAnother(e.target.checked)} />
        After saving, add another one
      </label>
      <ApplicationForm
        key={formKey}
        initial={emptyApplication(today, nowTimeStr())}
        submitLabel="Save application"
        onCancel={() => router.back()}
        onSaved={async (input) => {
          const app = await saveApplication(input);
          if (addAnother) {
            setSaved(`Saved: ${app.company} – ${app.position}. Add the next one.`);
            setFormKey((k) => k + 1);
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            router.push(`/applications/${app.id}`);
          }
        }}
      />
    </div>
  );
}
