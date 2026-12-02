"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/input";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useSessionStore } from "@/core/session/session.store";
import { CoverImageField } from "../common/CoverImageField";
import { useComposerImages } from "../../hooks/use-composer-images";
import { useCreateScheduleMutation } from "../../hooks/use-schedule-mutations";
import type {
  AudienceRequest,
  DeliveryMode,
  ScheduleRequest,
} from "../../types/sharing.types";
import {
  ScheduleAudienceFields,
  scheduleAudienceRequest,
} from "./ScheduleAudienceFields";

const modes: DeliveryMode[] = ["Offline", "Online", "Hybrid"];
const fieldClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

function httpUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function TimedPostForm({
  kind,
  onClose,
  onBusyChange,
}: {
  kind: "sharing" | "event";
  onClose: () => void;
  onBusyChange: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const userId = useSessionStore((state) => state.user?.id);
  const create = useCreateScheduleMutation();
  const images = useComposerImages();
  const busyRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [cover, setCover] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [mode, setMode] = useState<DeliveryMode>("Offline");
  const [location, setLocation] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [audience, setAudience] = useState<AudienceRequest>({
    audienceScope: "AllMembers",
    generationIds: [],
    departmentIds: [],
    clubRoleIds: [],
  });
  const isSharing = kind === "sharing";

  const save = async () => {
    if (busyRef.current) return;
    setError(undefined);
    if (!title.trim() || !summary.trim()) {
      setError(t("sharing.composer.requiredText"));
      return;
    }
    if (!start || !end || start >= end) {
      setError(t("sharing.composer.invalidTime"));
      return;
    }
    if (mode !== "Online" && !location.trim()) {
      setError(t("sharing.composer.locationRequired"));
      return;
    }
    if (mode !== "Offline" && !httpUrl(meetingUrl.trim())) {
      setError(t("sharing.composer.meetingRequired"));
      return;
    }
    if (
      isSharing
        ? !httpUrl(resourceUrl.trim())
        : registrationUrl.trim() && !httpUrl(registrationUrl.trim())
    ) {
      setError(
        t(
          isSharing
            ? "sharing.composer.resourceRequired"
            : "sharing.composer.invalidRegistration"
        )
      );
      return;
    }
    if (
      audience.audienceScope === "SelectedAudience" &&
      !audience.departmentIds.length &&
      !audience.clubRoleIds?.length
    ) {
      setError(t("sharing.composer.chooseAudience"));
      return;
    }

    busyRef.current = true;
    setPending(true);
    onBusyChange(true);
    try {
      const { coverImageUrl } = await images.resolve(cover);
      const request: ScheduleRequest = {
        ...scheduleAudienceRequest(audience),
        title: title.trim(),
        description: summary.trim(),
        sharingType: isSharing ? "Sharing" : "Event",
        deliveryMode: mode,
        startsAtLocal: start.length === 16 ? `${start}:00` : start,
        endsAtLocal: end.length === 16 ? `${end}:00` : end,
        timeZoneId: "Asia/Ho_Chi_Minh",
        location: mode === "Online" ? null : location.trim(),
        meetingUrl: mode === "Offline" ? null : meetingUrl.trim(),
        presenters: userId ? [{ userId, role: "Speaker", sortOrder: 0 }] : [],
        contentIds: [],
        details: {
          coverImageUrl,
          resourceUrl: isSharing ? resourceUrl.trim() : null,
          registrationUrl: isSharing ? null : registrationUrl.trim() || null,
        },
      };
      // Published immediately so it shows on the home page's upcoming sessions.
      await create.mutateAsync({ ...request, publish: true });
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : t("sharing.composer.saveFailed")
      );
    } finally {
      busyRef.current = false;
      setPending(false);
      onBusyChange(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {error && (
        <p
          role="alert"
          className="bg-destructive/10 text-destructive rounded-lg p-3 text-sm"
        >
          {error}
        </p>
      )}
      <fieldset disabled={pending} className="space-y-4">
        <TextField
          label={t("sharing.contentTitle")}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
        />
        <label className="block space-y-1 text-xs font-semibold">
          {t("sharing.summary")}
          <textarea
            className={fieldClass}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={3}
            maxLength={1000}
            required
          />
        </label>
        <CoverImageField
          value={cover}
          onImage={(file) => {
            try {
              setCover(images.stage(file));
              setError(undefined);
            } catch (failure) {
              if (failure instanceof Error) setError(failure.message);
            }
          }}
          onRemove={() => setCover("")}
        />
        <TextField
          type="url"
          label={t(
            isSharing
              ? "sharing.composer.resourceLink"
              : "sharing.composer.registrationLink"
          )}
          placeholder="https://"
          value={isSharing ? resourceUrl : registrationUrl}
          onChange={(event) =>
            (isSharing ? setResourceUrl : setRegistrationUrl)(
              event.target.value
            )
          }
          maxLength={2048}
          required={isSharing}
        />
        <div className="space-y-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold">
              {t("sharing.startsAt")}
              <input
                type="datetime-local"
                className={fieldClass}
                value={start}
                onChange={(event) => setStart(event.target.value)}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              {t("sharing.endsAt")}
              <input
                type="datetime-local"
                className={fieldClass}
                value={end}
                min={start || undefined}
                onChange={(event) => setEnd(event.target.value)}
                required
              />
            </label>
          </div>
          <p className="text-muted-foreground text-xs">
            {t("sharing.composer.localTime")}
          </p>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col">
            <span className="text-foreground mb-1.5 text-xs font-medium tracking-tight md:text-sm">
              {t("sharing.deliveryMode")}
            </span>
            <span className="relative">
              <select
                className="text-md text-foreground focus:border-brand focus:ring-brand/15 dark:focus:ring-brand/20 h-11 w-full appearance-none rounded-xl border border-neutral-300/90 bg-white pr-10 pl-3.5 shadow-2xs outline-none hover:border-neutral-400 focus:ring-3 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700"
                value={mode}
                onChange={(event) => {
                  const selectedMode = modes.find(
                    (item) => item === event.target.value
                  );
                  if (selectedMode) setMode(selectedMode);
                }}
              >
                {modes.map((item) => (
                  <option key={item} value={item}>
                    {t(`sharing.composer.${item}`)}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
              />
            </span>
          </label>
          {mode !== "Online" && (
            <TextField
              label={t("sharing.location")}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              maxLength={500}
              required
            />
          )}
          {mode !== "Offline" && (
            <TextField
              type="url"
              label={t("sharing.meetingUrl")}
              value={meetingUrl}
              onChange={(event) => setMeetingUrl(event.target.value)}
              maxLength={2048}
              required
            />
          )}
        </div>
        <ScheduleAudienceFields value={audience} onChange={setAudience} />
      </fieldset>
      <DialogFooter className="border-border flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onClose}
        >
          {t("sharing.composer.cancel")}
        </Button>
        <Button type="submit" variant="brand" loading={pending}>
          {t("sharing.sharePost")}
        </Button>
      </DialogFooter>
    </form>
  );
}
