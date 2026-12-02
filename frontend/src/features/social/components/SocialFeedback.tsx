import { ApiError } from "@/core/http/api-error";
import { Button } from "@/components/ui/button";

export function SocialError({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  if (!error) return null;
  let message = "Something went wrong. Please try again.";
  if (error instanceof ApiError) {
    if (error.status === 412)
      message =
        "This has changed since you opened it. Latest data has been reloaded. Review and try again.";
    else if (error.status === 403)
      message = "You no longer have permission to perform this action.";
    else if (error.status === 404)
      message = "This item is no longer available.";
    else if (error.status === 429)
      message = "Too many requests. Please wait a moment before trying again.";
    else if (error.status === 400 || error.status === 409)
      message =
        "Please check your input. The item may have changed or no longer allow this action.";
  }
  return (
    <div
      role="alert"
      className="border-destructive/30 text-destructive my-2 rounded-lg border p-3 text-sm"
    >
      <p>{message}</p>
      {error instanceof ApiError &&
        error.validationErrors &&
        Object.entries(error.validationErrors).map(([field, messages]) => (
          <p key={field}>
            {field}: {messages.join(" ")}
          </p>
        ))}
      {error instanceof ApiError && error.traceId && (
        <p className="mt-1 text-xs">Reference: {error.traceId}</p>
      )}
      {retry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
export function LoadMore({
  available,
  pending,
  onClick,
}: {
  available: boolean;
  pending: boolean;
  onClick: () => void;
}) {
  return available ? (
    <Button variant="outline" disabled={pending} onClick={onClick}>
      {pending ? "Loading…" : "Load more"}
    </Button>
  ) : null;
}
