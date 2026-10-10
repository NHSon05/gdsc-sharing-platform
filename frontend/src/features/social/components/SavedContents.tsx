"use client";
import { FeedPostCard } from "@/features/sharing";
import { useSaved } from "../hooks/use-social";
import { LoadMore, SocialError } from "./SocialFeedback";

export function SavedContents() {
  const query = useSaved();
  const items = query.data?.pages.flatMap(p => p.items) ?? [];
  return <section className="mx-auto max-w-4xl space-y-5 p-4 sm:p-8">
    <h1 className="text-2xl font-bold">Saved articles</h1>
    <p className="text-sm text-muted-foreground">Your private reading list.</p>
    {query.isPending && <p role="status">Loading saved articles…</p>}
    <SocialError error={query.error} retry={() => void query.refetch()} />
    {!query.isPending && !query.isError && !items.length && <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">No saved articles yet. Use Save on an article to keep it here.</p>}
    {[...new Map(items.map(item => [item.content.id, item])).values()].map(item => <div key={item.content.id} className="space-y-2">
      <p className="text-xs text-muted-foreground">Saved <time dateTime={item.savedAtUtc}>{new Date(item.savedAtUtc).toLocaleDateString("en-US")}</time></p>
      <FeedPostCard content={item.content} />
    </div>)}
    <LoadMore available={query.hasNextPage} pending={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} />
  </section>;
}
