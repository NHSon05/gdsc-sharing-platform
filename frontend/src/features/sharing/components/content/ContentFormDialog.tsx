"use client";

import { Textarea } from "@/components/ui/input";
import { useId, useRef, useState } from "react";
import { BookOpen, CalendarDays, Presentation } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TextField } from "@/components/ui/input";
import { useTranslation } from "@/core/i18n/i18n.context";
import { CoverImageField } from "../common/CoverImageField";
import { MarkdownEditor } from "../common/MarkdownEditor";
import { TimedPostForm } from "../schedule/TimedPostForm";
import { useComposerImages } from "../../hooks/use-composer-images";
import {
  useCreateContentMutation,
  usePublishContentMutation,
  useUpdateContentMutation,
} from "../../hooks/use-content-mutations";
import { useTagsQuery } from "../../hooks/use-tags-query";
import type {
  ContentRequest,
  ContentResponse,
} from "../../types/sharing.types";

interface ContentFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: ContentResponse | null;
  onSuccess?: (content: ContentResponse) => void;
}

type ComposerKind = "sharing" | "blog" | "event";
const postTypes = [
  { kind: "sharing", Icon: Presentation },
  { kind: "blog", Icon: BookOpen },
  { kind: "event", Icon: CalendarDays },
] as const;

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 200)
    .replace(/^-+|-+$/g, "");
}

function BlogForm({
  initialData,
  onClose,
  onSuccess,
  onBusyChange,
}: Omit<ContentFormDialogProps, "isOpen"> & {
  onBusyChange: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const { data: tags = [] } = useTagsQuery();
  const create = useCreateContentMutation();
  const update = useUpdateContentMutation();
  const publish = usePublishContentMutation();
  const images = useComposerImages();
  const busyRef = useRef(false);

  const [title, setTitle] = useState(initialData?.content.title ?? "");
  const [summary, setSummary] = useState(initialData?.content.summary ?? "");
  const [cover, setCover] = useState(initialData?.content.coverImageUrl ?? "");
  const [markdown, setMarkdown] = useState(initialData?.bodyMarkdown ?? "");
  const [tagIds, setTagIds] = useState(
    initialData?.tags.map(({ id }) => id) ?? []
  );
  const [error, setError] = useState<string>();
  const [attempted, setAttempted] = useState(false);
  const summaryErrorId = useId();
  const missingSummary = attempted && !summary.trim();
  const [pending, setPending] = useState(false);
  const [createdDraft, setCreatedDraft] = useState<ContentResponse>();
  const slug =
    initialData?.content.slug ??
    createdDraft?.content.slug ??
    generateSlug(title);

  const stageImage = (file: File) => {
    try {
      setError(undefined);
      return images.stage(file);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : t("sharing.composer.saveFailed")
      );
    }
  };

  const save = async (form: HTMLFormElement) => {
    if (busyRef.current) return;
    setError(undefined);
    if (!title.trim() || !summary.trim() || !markdown.trim()) {
      setAttempted(true);
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      return;
    }
    const finalSlug = slug || `blog-${crypto.randomUUID().slice(0, 8)}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
      setError(t("sharing.composer.invalidSlug"));
      return;
    }

    busyRef.current = true;
    setPending(true);
    onBusyChange(true);
    try {
      const { coverImageUrl, bodyMarkdown } = await images.resolve(
        cover,
        markdown.trim()
      );
      const request: ContentRequest = {
        title: title.trim(),
        slug: finalSlug,
        summary: summary.trim(),
        bodyMarkdown,
        tagIds,
        contributorUserIds:
          initialData?.authors
            .filter((author) => author.role === "Contributor")
            .map(({ userId }) => userId) ?? [],
        coverImageUrl,
      };
      const existing = initialData ?? createdDraft;
      let result = existing
        ? await update.mutateAsync({
            id: existing.content.id,
            request,
            version: existing.content.version,
          })
        : await create.mutateAsync(request);

      if (!initialData) setCreatedDraft(result);
      if (!initialData) {
        result = await publish.mutateAsync({
          id: result.content.id,
          version: result.content.version,
        });
      }
      onSuccess?.(result);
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
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save(event.currentTarget);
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
          error={
            attempted && !title.trim() && t("sharing.composer.requiredTitle")
          }
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
        />
        <label className="block space-y-1 text-xs font-semibold">
          {t("sharing.summary")}{" "}
          <span aria-hidden="true" className="text-rose-500">
            *
          </span>
          <Textarea
            value={summary}
            aria-invalid={missingSummary}
            aria-describedby={missingSummary ? summaryErrorId : undefined}
            onChange={(event) => setSummary(event.target.value)}
            rows={3}
            maxLength={1000}
            required
          />
          {missingSummary && (
            <span id={summaryErrorId} className="text-destructive block">
              {t("sharing.composer.requiredSummary")}
            </span>
          )}
        </label>
        <CoverImageField
          value={cover}
          onImage={(file) => {
            const url = stageImage(file);
            if (url) setCover(url);
          }}
          onRemove={() => setCover("")}
        />
        <div className="space-y-1">
          <p className="text-xs font-semibold">
            {t("sharing.bodyMarkdown")}{" "}
            <span aria-hidden="true" className="text-rose-500">
              *
            </span>
          </p>
          <MarkdownEditor
            required
            error={
              attempted && !markdown.trim()
                ? t("sharing.composer.requiredBody")
                : undefined
            }
            value={markdown}
            onChange={setMarkdown}
            onImage={stageImage}
            placeholder={t("sharing.composer.blogPlaceholder")}
            minHeight="min-h-64"
          />
          <p className="text-muted-foreground text-xs">
            {t("sharing.composer.inlineImageHint")}
          </p>
        </div>
        {tags.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-xs font-medium">
              {t("sharing.tags")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <label
                  key={tag.id}
                  className="border-border flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={tagIds.includes(tag.id)}
                    onChange={() =>
                      setTagIds((previous) =>
                        previous.includes(tag.id)
                          ? previous.filter((id) => id !== tag.id)
                          : [...previous, tag.id]
                      )
                    }
                  />
                  {tag.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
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
          {t(
            initialData ? "sharing.composer.saveChanges" : "sharing.sharePost"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function ContentComposer({
  initialData,
  onClose,
  onSuccess,
  busy,
  onBusyChange,
}: Omit<ContentFormDialogProps, "isOpen"> & {
  busy: boolean;
  onBusyChange: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const [type, setType] = useState<ComposerKind>("blog");
  const [hasTimedDraft, setHasTimedDraft] = useState(false);
  const [timedKind, setTimedKind] = useState<"sharing" | "event">("sharing");

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t(initialData ? "sharing.editContent" : "sharing.createContent")}
        </DialogTitle>
      </DialogHeader>
      {!initialData && (
        <fieldset className="my-4" disabled={busy}>
          <legend className="mb-2 text-xs font-semibold">
            {t("sharing.composer.type")}
          </legend>
          <SegmentedControl
            label={t("sharing.composer.type")}
            value={type}
            onValueChange={(kind) => {
              setType(kind);
              if (kind !== "blog") {
                setHasTimedDraft(true);
                setTimedKind(kind);
              }
            }}
            options={postTypes.map(({ kind, Icon }) => ({
              value: kind,
              label: t(`sharing.composer.${kind}`),
              text: t(`sharing.composer.${kind}`),
              icon: <Icon className="size-4" />,
            }))}
            className="w-full"
          />
        </fieldset>
      )}
      <div hidden={type !== "blog"}>
        <BlogForm
          initialData={initialData}
          onClose={onClose}
          onSuccess={onSuccess}
          onBusyChange={onBusyChange}
        />
      </div>
      {hasTimedDraft && (
        <div hidden={type === "blog"}>
          <TimedPostForm
            kind={timedKind}
            onClose={onClose}
            onBusyChange={onBusyChange}
          />
        </div>
      )}
    </>
  );
}

export function ContentFormDialog({
  isOpen,
  onClose,
  initialData,
  onSuccess,
}: ContentFormDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] max-w-3xl overflow-y-auto p-6"
        showCloseButton={!busy}
      >
        {isOpen && (
          <ContentComposer
            key={initialData?.content.id ?? "new-content"}
            initialData={initialData}
            onClose={onClose}
            onSuccess={onSuccess}
            busy={busy}
            onBusyChange={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
