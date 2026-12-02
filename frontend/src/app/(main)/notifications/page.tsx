import { Suspense } from "react";
import { NotificationsPage } from "@/features/social";
export default function Page() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-8">
          Loading notifications…
        </p>
      }
    >
      <NotificationsPage />
    </Suspense>
  );
}
