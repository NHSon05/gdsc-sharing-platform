import { PageEntrance } from "@/components/layout/PageEntrance";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageEntrance>{children}</PageEntrance>;
}
