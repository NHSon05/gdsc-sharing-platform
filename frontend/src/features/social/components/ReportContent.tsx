"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/core/i18n/i18n.context";
import { ApiError } from "@/core/http/api-error";
import { useReportContent } from "../hooks/use-social";
import {
  contentReportReasons,
  type ContentReportReason,
} from "../types/social.types";
import { SocialError } from "./SocialFeedback";

const MAX_DETAILS = 2000;

export function ReportContentButton({ contentId }: { contentId: string }) {
  const { t } = useTranslation();
  const report = useReportContent(contentId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ContentReportReason>("Spam");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const alreadyReported =
    report.error instanceof ApiError && report.error.status === 409;
  const needsDetails = reason === "Other" && !details.trim();

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      report.reset();
      setReason("Spam");
      setDetails("");
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        disabled={sent}
        leftIcon={<Flag className="size-4" />}
        onClick={() => setOpen(true)}
        className="text-xs text-neutral-500 dark:text-zinc-400"
      >
        {t(sent ? "report.sent" : "report.action")}
      </Button>

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("report.title")}</DialogTitle>
            <DialogDescription>{t("report.description")}</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4 pt-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (needsDetails) return;
              report.mutate(
                { reason, details },
                {
                  onSuccess: () => {
                    setSent(true);
                    close(false);
                  },
                }
              );
            }}
          >
            <fieldset className="space-y-2" disabled={report.isPending}>
              <legend className="mb-1 text-xs font-semibold">
                {t("report.reason")}
              </legend>
              {contentReportReasons.map((value) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={value}
                    checked={reason === value}
                    onChange={() => setReason(value)}
                  />
                  {t(`report.reasons.${value}`)}
                </label>
              ))}
            </fieldset>
            <label className="block space-y-1 text-xs font-semibold">
              <span>
                {t(
                  reason === "Other"
                    ? "report.detailsRequired"
                    : "report.details"
                )}
              </span>
              <textarea
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={MAX_DETAILS}
                rows={3}
                required={reason === "Other"}
                disabled={report.isPending}
                className="focus:border-brand w-full rounded-xl border border-neutral-200 bg-white p-3 text-sm font-normal focus:outline-hidden dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            {alreadyReported ? (
              <p role="alert" className="text-destructive text-sm">
                {t("report.duplicate")}
              </p>
            ) : (
              <SocialError error={report.error} />
            )}
            <DialogFooter className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => close(false)}
              >
                {t("report.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={report.isPending}
                disabled={needsDetails}
              >
                {t("report.submit")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
