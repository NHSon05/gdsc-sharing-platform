import { notFound } from "next/navigation";
import { AssignmentDetail } from "@/features/assignments";

export default async function AssignmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) notFound();
  return (
    <AssignmentDetail
      id={id}
      managed={(await searchParams).tab === "managed"}
    />
  );
}
