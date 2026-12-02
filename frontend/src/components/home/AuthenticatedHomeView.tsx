import { InfiniteFeedStream } from "@/features/sharing/components/feed/InfiniteFeedStream";
import { QuickShareComposer } from "@/features/sharing/components/feed/QuickShareComposer";
import { HomeSidebar } from "./HomeSidebar";

export function AuthenticatedHomeView() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-(--home-column-gap)">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <QuickShareComposer />
      </div>
      <HomeSidebar />
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <InfiniteFeedStream />
      </div>
    </div>
  );
}
