import { LoaderCircle } from "lucide-react";

export function PageLoading({
  message = "Loading page…",
}: {
  message?: string;
}) {
  return (
    <div
      role="status"
      data-page-loading=""
      className="text-muted-foreground flex min-h-48 items-center justify-center gap-2 px-4 py-8 text-sm font-medium"
    >
      <LoaderCircle
        aria-hidden="true"
        className="text-brand size-5 motion-safe:animate-spin"
      />
      {message}
    </div>
  );
}
