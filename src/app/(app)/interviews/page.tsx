"use client";

import { useState } from "react";
import Link from "next/link";
import { useData } from "@/components/DataProvider";
import { InterviewForm } from "@/components/InterviewForm";
import { Button, Card, Dialog, Empty, PageHeader, StatusBadge } from "@/components/ui";
import type { Interview } from "@/lib/types";
import { formatDate, formatTime, relativeDays, weekday } from "@/lib/dates";

function InterviewRow({ iv, today, onOpen }: { iv: Interview; today: string; onOpen: () => void }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="font-medium hover:text-primary">
          {iv.company}
          {iv.position && <span className="font-normal text-ink-2"> · {iv.position}</span>}
        </div>
        <div className="mt-0.5 text-sm text-ink-2">
          {iv.round ?? "Interview"}
          {iv.interview_date && (
            <>
              {" · "}
              {weekday(iv.interview_date)} {formatDate(iv.interview_date)}
              {iv.interview_time && ` at ${formatTime(iv.interview_time)}`}
              {iv.interview_date >= today && ` (${relativeDays(iv.interview_date, today)})`}
            </>
          )}
          {iv.mode && ` · ${iv.mode}`}
        </div>
        {iv.notes && <p className="mt-1 line-clamp-2 text-sm text-ink-2">{iv.notes}</p>}
      </button>
      <div className="flex flex-col items-end gap-1">
        <StatusBadge status={iv.result} />
        {iv.application_id && (
          <Link href={`/applications/${iv.application_id}`} className="text-xs text-primary hover:underline">
            Application
          </Link>
        )}
      </div>
    </li>
  );
}

export default function InterviewsPage() {
  const { interviews, today } = useData();
  const [dialog, setDialog] = useState<{ open: boolean; existing?: Interview }>({ open: false });

  const upcoming = interviews
    .filter((i) => i.interview_date && i.interview_date >= today)
    .sort((a, b) => (a.interview_date! + (a.interview_time ?? "")).localeCompare(b.interview_date! + (b.interview_time ?? "")));
  const past = interviews
    .filter((i) => !i.interview_date || i.interview_date < today)
    .sort((a, b) => (b.interview_date ?? "").localeCompare(a.interview_date ?? ""));

  const passed = interviews.filter((i) => i.result === "Passed" || i.result === "Offer Received").length;
  const decided = interviews.filter((i) => ["Passed", "Failed", "Offer Received"].includes(i.result)).length;

  return (
    <div>
      <PageHeader
        title="Interviews"
        subtitle={
          interviews.length
            ? `${interviews.length} interview${interviews.length === 1 ? "" : "s"} · ${passed} of ${decided} decided rounds passed`
            : "Add a row whenever you get an interview call. Write down the questions so you can prepare for the next one."
        }
        actions={
          <Button variant="primary" onClick={() => setDialog({ open: true })}>
            + Add interview
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Upcoming (${upcoming.length})`}>
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((iv) => (
                <InterviewRow key={iv.id} iv={iv} today={today} onOpen={() => setDialog({ open: true, existing: iv })} />
              ))}
            </ul>
          ) : (
            <Empty>No upcoming interviews.</Empty>
          )}
        </Card>
        <Card title={`Past (${past.length})`}>
          {past.length ? (
            <ul className="divide-y divide-line">
              {past.map((iv) => (
                <InterviewRow key={iv.id} iv={iv} today={today} onOpen={() => setDialog({ open: true, existing: iv })} />
              ))}
            </ul>
          ) : (
            <Empty>No past interviews yet.</Empty>
          )}
        </Card>
      </div>
      <Dialog open={dialog.open} onClose={() => setDialog({ open: false })} title={dialog.existing ? "Edit interview" : "Add interview"}>
        <InterviewForm existing={dialog.existing} onDone={() => setDialog({ open: false })} />
      </Dialog>
    </div>
  );
}
