"use client";

import { useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { TextField } from "@/components/ui/input";
import { httpClient } from "@/core/http/http-client";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useDebounce } from "@/hooks/use-debounce";

const kinds = ["member", "blog", "event", "sharing"] as const;
type SearchResult = {
  id: string;
  title: string;
} & (
  | { kind: "blog"; slug: string }
  | { kind: Exclude<(typeof kinds)[number], "blog">; slug: null }
);

function destination(item: SearchResult) {
  if (item.kind === "blog") return `/sharing/${encodeURIComponent(item.slug)}`;
  if (item.kind === "member") return `/members?memberId=${item.id}`;
  return `/schedule?id=${item.id}`;
}

export function GlobalSearch({ userId }: { userId: string }) {
  const router = useRouter();
  const { dict } = useTranslation();
  const labels = dict.globalSearch;
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const term = value.trim();
  const debounced = useDebounce(term, 300);
  const visible = open && term.length >= 2;
  const q = visible && term === debounced ? term : "";

  const results = useQuery({
    queryKey: ["global-search", userId, q],
    enabled: Boolean(q),
    queryFn: async ({ signal }) => {
      const response = await httpClient.get<SearchResult[]>("/api/v1/search", {
        params: { q },
        signal,
      });
      return response.data;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const groups = kinds
    .map((kind) => ({
      kind,
      items: results.data?.filter((item) => item.kind === kind) ?? [],
    }))
    .filter((group) => group.items.length);

  return (
    <Autocomplete.Root
      mode="none"
      autoHighlight="always"
      openOnInputClick
      open={visible}
      onOpenChange={setOpen}
      value={value}
      onValueChange={(next, details) => {
        if (details.reason !== "item-press") setValue(next);
      }}
      items={groups}
      itemToStringValue={(item) => item.title}
    >
      <Autocomplete.Input
        maxLength={100}
        placeholder={labels.placeholder}
        aria-label={labels.placeholder}
        render={<TextField variant="search" onClear={() => setValue("")} />}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          align="start"
          sideOffset={8}
          className="z-50 w-[min(32rem,calc(100vw-2rem))] md:w-(--anchor-width)"
        >
          <Autocomplete.Popup className="border-border bg-popover text-popover-foreground max-h-[min(60dvh,var(--available-height))] overflow-y-auto rounded-2xl border p-2 shadow-lg">
            <Autocomplete.Status className="text-muted-foreground p-3 text-sm empty:hidden">
              {results.isPending
                ? labels.loading
                : results.isError
                  ? labels.error
                  : !groups.length
                    ? dict.common.noResults
                    : null}
            </Autocomplete.Status>
            <Autocomplete.List>
              {(group: (typeof groups)[number]) => (
                <Autocomplete.Group key={group.kind}>
                  <Autocomplete.GroupLabel className="text-muted-foreground px-3 py-2 text-xs font-bold">
                    {labels[group.kind]}
                  </Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(item: SearchResult) => (
                      <Autocomplete.Item
                        key={item.id}
                        value={item}
                        className="data-highlighted:bg-accent cursor-pointer truncate rounded-lg px-3 py-2 text-sm"
                        onClick={() => {
                          setValue("");
                          setOpen(false);
                          router.push(destination(item));
                        }}
                      >
                        {item.title}
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
