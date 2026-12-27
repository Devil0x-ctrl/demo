"use client";

import { useState } from "react";

import Link from "next/link";

import { Download, Landmark } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { CLAIM_LIMIT, giftAidOf, overclaimed, prepareClaim, sum } from "@/lib/hr/donations/summary";
import { formatMoney, todayKey } from "@/lib/hr/format";
import type { IndustryRecord } from "@/lib/hr/types";
import { workUrl } from "@/lib/hr/work";
import { num } from "@/lib/hr/work/helpers";

import { useHr } from "../../../_components/hr-provider";
import { ConfirmButton } from "../../../_components/record-dialog";
import { useDownload } from "../../../_components/use-download";

const HEADINGS = [
  "Item",
  "Title",
  "First name",
  "Last name",
  "House name or number",
  "Postcode",
  "Aggregated donations",
  "Sponsored event",
  "Donation date (DD/MM/YY)",
  "Amount",
];

/** Everything ready to claim, in the order of HMRC's own form, and what is missing from the rest. */
export function GiftAidButton({ donations }: Readonly<{ donations: IndustryRecord[] }>) {
  const { donations: actions } = useHr();
  const { canDownload, downloadExcel } = useDownload();
  const [open, setOpen] = useState(false);
  const today = todayKey();
  const { ready, problems } = prepareClaim(donations, today);
  const claim = ready.slice(0, CLAIM_LIMIT);
  const returned = overclaimed(donations);
  const total = sum(
    claim.map((line) => line.row),
    giftAidOf,
  );

  const save = () =>
    downloadExcel(`gift-aid-claim-${today}.xlsx`, [
      {
        name: "Ready to claim",
        rows: [
          HEADINGS,
          ...claim.map(({ cells }, index) => [index + 1, ...cells.slice(0, 5), "", "", ...cells.slice(5)]),
        ],
      },
      ...(problems.length > 0
        ? [
            {
              name: "Not ready",
              rows: [
                ["Donor", "Date", "Amount", "What is missing"],
                ...problems.map(({ row, problem }) => [row.title, row.data.received_on, num(row.data.amount), problem]),
              ],
            },
          ]
        : []),
    ]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Landmark data-icon="inline-start" />
        Gift Aid claim
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Gift Aid claim</DialogTitle>
          <DialogDescription>
            {claim.length === 0
              ? "Nothing is ready to claim yet."
              : `${claim.length} ${claim.length === 1 ? "gift is" : "gifts are"} ready, worth ${formatMoney(total)} from HMRC.`}
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 flex max-h-[60dvh] min-w-0 flex-col gap-4 overflow-y-auto px-1 text-sm">
          {returned.length > 0 && (
            <Alert variant="destructive">
              <AlertTitle>Tell HMRC about returned gifts</AlertTitle>
              <AlertDescription>
                <p>
                  You gave money back on {returned.length === 1 ? "a gift" : `${returned.length} gifts`} after claiming
                  Gift Aid. Put the amount over-claimed in the box for it on your next claim.
                </p>
                <ul className="list-disc pl-5">
                  {returned.slice(0, 5).map((row) => (
                    <li key={row.id}>
                      <Link href={workUrl("donations", row.id)}>{row.title}</Link>, up to{" "}
                      {formatMoney(Math.round(num(row.data.refunded_amount) * 25) / 100)}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          {problems.length > 0 && (
            <section aria-label="Not ready" className="flex flex-col gap-1">
              <h3 className="font-medium">
                {problems.length} not ready, worth{" "}
                {formatMoney(
                  sum(
                    problems.map((item) => item.row),
                    giftAidOf,
                  ),
                )}
              </h3>
              <ul className="flex flex-col gap-1">
                {problems.slice(0, 8).map(({ row, problem }) => (
                  <li key={row.id}>
                    <Link className="underline underline-offset-4" href={workUrl("donations", row.id)}>
                      {row.title}
                    </Link>
                    <span className="text-muted-foreground"> · {problem}</span>
                  </li>
                ))}
              </ul>
              {problems.length > 8 && <p className="text-muted-foreground">The rest are listed in the Excel file.</p>}
            </section>
          )}
          {claim.length > 0 && (
            <section aria-label="How to claim" className="flex flex-col gap-1">
              <h3 className="font-medium">How to claim</h3>
              <ol className="flex list-decimal flex-col gap-1 pl-5">
                <li>Download the list below. Its columns are in the same order as HMRC's form.</li>
                <li>
                  Get{" "}
                  <a
                    className="underline underline-offset-4"
                    href="https://www.gov.uk/government/publications/gift-aid-schedule-spreadsheets-to-claim-back-tax-on-donations"
                    target="_blank"
                    rel="noreferrer"
                  >
                    HMRC's own spreadsheet
                  </a>{" "}
                  and fill it in from the list. HMRC only accepts its own file, and warns that pasting into it can cause
                  errors, so use Paste Values and check it.
                </li>
                <li>Send it to HMRC, then come back and mark these gifts as claimed.</li>
              </ol>
              {ready.length > CLAIM_LIMIT && (
                <p className="text-muted-foreground">
                  HMRC takes 1,000 lines at a time. The oldest 1,000 are in this list, and {ready.length - CLAIM_LIMIT}{" "}
                  wait for the next one.
                </p>
              )}
            </section>
          )}
        </div>
        <DialogFooter>
          {claim.length > 0 && (
            <ConfirmButton
              label="Mark as claimed"
              title={`Mark ${claim.length} ${claim.length === 1 ? "gift" : "gifts"} as claimed?`}
              description="Only do this after you have sent the claim to HMRC. They leave this list so they are not claimed again."
              confirmLabel="I have sent the claim"
              buttonProps={{ size: "default", variant: "outline" }}
              onConfirm={async () => {
                const count = await actions.markClaimed(claim.map((line) => line.row.id));
                if (count === null) return;
                setOpen(false);
                toast.add({ type: "success", title: `${count} marked as claimed` });
              }}
            />
          )}
          {canDownload && (claim.length > 0 || problems.length > 0) && (
            <Button onClick={() => void save()}>
              <Download data-icon="inline-start" />
              Download list
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
