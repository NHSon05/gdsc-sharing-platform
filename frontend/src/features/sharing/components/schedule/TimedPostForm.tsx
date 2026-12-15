"use client";

import { Dropdown } from "@/components/ui/dropdown";
import { Input, Textarea } from "@/components/ui/input";
import { useRef, useState } from "react";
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
import { DURATIONS, addMinutes, durationLabel } from "./duration";
import { ResourceFolderLink } from "./ResourceFolderLink";
import { LocationField } from "./LocationField";

const modes: DeliveryMode[] = ["Offline", "Online", "Hybrid"];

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
  const [minutes, setMinutes] = useState(60);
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
  // Sharing sessions pick a duration; the end time follows from it.
  const endValue = isSharing ? addMinutes(start, minutes) : end;

  const save = async () => {
    if (busyRef.current) return;
    setError(undefined);
    if (!title.trim() || !summary.trim()) {
      setError(t("sharing.composer.requiredText"));
      return;
    }
    if (!start || !endValue || start >= endValue) {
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
        endsAtLocal: endValue.length === 16 ? `${endValue}:00` : endValue,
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
          <Textarea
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
          endIcon={isSharing && <ResourceFolderLink />}
          supportingText={
            isSharing ? t("sharing.composer.resourceUploadHint") : undefined
          }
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
          <div
            className={`grid items-end gap-3 ${isSharing ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
          >
            <label className="space-y-1 text-xs font-semibold">
              {t("sharing.startsAt")}
              <Input
                type="datetime-local"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                required
              />
            </label>
            {isSharing && (
              <div className="flex min-w-0 flex-col space-y-1 text-xs font-semibold">
                <span>{t("sharing.composer.duration")}</span>
                <Dropdown
                  label={t("sharing.composer.duration")}
                  value={String(minutes)}
                  onValueChange={(value) => setMinutes(Number(value))}
                  options={DURATIONS.map((item) => ({
                    value: String(item),
                    label: durationLabel(item),
                  }))}
                />
              </div>
            )}
            <label className="space-y-1 text-xs font-semibold">
              {t("sharing.endsAt")}
              <Input
                type="datetime-local"
                value={endValue}
                min={start || undefined}
                onChange={(event) => setEnd(event.target.value)}
                readOnly={isSharing}
                tabIndex={isSharing ? -1 : undefined}
                className={isSharing ? "bg-muted cursor-default" : undefined}
                required
              />
            </label>
          </div>
          <p className="text-muted-foreground text-xs">
            {t("sharing.composer.localTime")}
          </p>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-foreground mb-1.5 text-xs font-medium tracking-tight md:text-sm">
              {t("sharing.deliveryMode")}
            </span>
            <Dropdown
              label={t("sharing.deliveryMode")}
              value={mode}
              onValueChange={(value) => {
                const selectedMode = modes.find((item) => item === value);
                if (selectedMode) setMode(selectedMode);
              }}
              options={modes.map((item) => ({
                value: item,
                label: t(`sharing.composer.${item}`),
              }))}
              className="h-11"
            />
          </div>
          {mode !== "Online" && (
            <LocationField
              value={location}
              onChange={setLocation}
              disabled={pending}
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
