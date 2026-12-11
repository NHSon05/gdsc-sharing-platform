"use client";

import { Textarea } from "@/components/ui/input";
import { useState } from "react";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useCancelScheduleMutation } from "../../hooks/use-schedule-mutations";
import type { ScheduleResponse } from "../../types/sharing.types";

/** Asks for a reason and cancels the schedule; shared by Admin and the schedule's creator. */
export function CancelScheduleDialog({
  schedule,
  onClose,
}: {
  schedule: ScheduleResponse | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const cancel = useCancelScheduleMutation();
  const [reason, setReason] = useState("");

  const close = () => {
    setReason("");
    cancel.reset();
    onClose();
  };

  const error = cancel.error
    ? cancel.error.status === 412
      ? t("sharing.concurrencyError")
      : cancel.error.message
    : null;

  return (
    <Dialog open={Boolean(schedule)} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white">
            <XCircle className="size-4 text-rose-500" />
            <span>Cancel Session</span>
          </DialogTitle>
        </DialogHeader>
        <label className="block space-y-3 pt-2">
          <span className="text-xs text-neutral-500 dark:text-zinc-400">
            Please enter the reason for cancelling this session.
          </span>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Speaker unavailable, rescheduled..."
            rows={3}

            required
          />
        </label>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <DialogFooter className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={close}>
            Back
          </Button>
          <Button
            loading={cancel.isPending}
            variant="destructive"
            disabled={!reason.trim() || cancel.isPending}
            onClick={() =>
              schedule &&
              cancel.mutate(
                {
                  id: schedule.id,
                  request: { reason: reason.trim() },
                  version: schedule.version,
                },
                { onSuccess: close }
              )
            }
          >
            Confirm Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
