import { Suspense } from "react";
import { LoadingState } from "@/components/ui/loading-state";
import { AssignmentsView } from "@/features/assignments";

export default function AssignmentsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AssignmentsView />
    </Suspense>
  );
}
