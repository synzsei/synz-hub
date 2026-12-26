"use client";

import { Dialog } from "@base-ui/react/dialog";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";

import { Glide, GlideItem } from "@/components/glide";
import { ProjectDot } from "@/components/project/project-color";
import { StatusMark } from "@/components/project/status-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { backdrop, popup } from "@/components/ui/popup";
import { apiPaths } from "@/lib/api-paths";
import { searchWords } from "@/lib/search-words";
import { useDebounced } from "@/lib/use-debounced";
import { read } from "@/lib/use-live";
import { cn } from "@/lib/utils";
import type { SearchResult } from "@/server/data/search";

const never = () => () => {};
/** Whether this device's shortcuts use ⌘. Not known on the server. */
const useIsApple = () =>
  useSyncExternalStore(
    never,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );

/** A button that opens search, which ⌘K or Ctrl+K does from anywhere. */
export function Search({ linkName }: { linkName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const isApple = useIsApple();

  useEffect(() => {
    const open = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || event.shiftKey || event.altKey) {
        return;
      }
      if (event.metaKey === event.ctrlKey) return;
      // Browsers use it for their own search.
      event.preventDefault();
      setIsOpen(true);
    };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger
        render={
          <Button
            variant="outline"
            className="px-2 font-normal md:justify-start"
          />
        }
      >
        <SearchIcon aria-hidden />
        Search
        <kbd
          aria-hidden
          className="ml-auto font-sans text-xs text-muted-foreground max-md:hidden"
        >
          {isApple ? "⌘K" : "Ctrl K"}
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className={backdrop} />
        <Dialog.Popup
          className={cn(
            popup,
            "fixed top-[10dvh] left-1/2 z-50 flex max-h-[80dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col p-2",
          )}
        >
          <Dialog.Title className="sr-only">Search this Workspace</Dialog.Title>
          <SearchField linkName={linkName} onClose={() => setIsOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function hrefOf(linkName: string, result: SearchResult) {
  if (result.kind === "project") {
    return `/${linkName}/projects/${result.prefix}`;
  }
  const { key, commentId } = result;
  return `/${linkName}/${key}${commentId ? `#comment-${commentId}` : ""}`;
}

function SearchField({
  linkName,
  onClose,
}: {
  linkName: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState(0);
  const query = useDebounced(text.trim(), 150);
  const isAsking = searchWords(query).length > 0;
  const { data, isPlaceholderData } = useQuery<SearchResult[]>({
    queryKey: [apiPaths.search(linkName, query)],
    queryFn: ({ signal }) => read(apiPaths.search(linkName, query), signal),
    enabled: isAsking,
    placeholderData: keepPreviousData,
    refetchInterval: false,
  });
  const results = (isAsking && data) || [];
  const isReady = isAsking && data && !isPlaceholderData;
  const active = Math.min(chosen, results.length - 1);

  function keyDown(event: KeyboardEvent) {
    if (results.length === 0 || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      // What's shown may still be for what was typed before.
      if (!isReady || query !== text.trim()) return;
      router.push(hrefOf(linkName, results[active]));
      onClose();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (active + step + results.length) % results.length;
    setChosen(next);
    document
      .getElementById(`${id}-${next}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <Input
        autoFocus
        type="search"
        role="combobox"
        aria-label="Search"
        aria-expanded={results.length > 0}
        aria-controls={`${id}-results`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        placeholder="Search Tasks, Comments and Projects"
        autoComplete="off"
        maxLength={200}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setChosen(0);
        }}
        onKeyDown={keyDown}
      />
      <p role="status" className="sr-only">
        {isReady &&
          `${results.length} ${results.length === 1 ? "result" : "results"}`}
      </p>
      {isReady && results.length === 0 && (
        <p className="px-2.5 py-2 text-muted-foreground">
          Nothing found for “{query}”.
        </p>
      )}
      <Glide
        id={`${id}-results`}
        role="listbox"
        aria-label="Results"
        className="overflow-y-auto"
      >
        {results.map((result, i) => (
          <GlideItem
            key={result.kind === "project" ? result.prefix : result.key}
            isPointed={i === active}
            render={
              <Link
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                prefetch={false}
                href={hrefOf(linkName, result)}
                onClick={onClose}
                // Not when it comes under the mouse because the list scrolls.
                onPointerMove={() => setChosen(i)}
              />
            }
            className="mt-1 flex flex-col gap-0.5 px-2.5 py-1.5"
          >
            <Result result={result} />
          </GlideItem>
        ))}
      </Glide>
    </>
  );
}

const PLACES = {
  key: null,
  title: null,
  description: "Description",
  comment: "Comment",
};

function Result({ result }: { result: SearchResult }) {
  if (result.kind === "project") {
    return (
      <span className="flex items-center gap-2">
        <ProjectDot color={result.color} />
        <span className="min-w-0 truncate font-medium">{result.name}</span>
        <span className="ml-auto text-muted-foreground">
          {result.isArchived ? "Archived Project" : "Project"}
        </span>
      </span>
    );
  }
  const { key, title, status, category, project, foundIn, excerpt } = result;
  return (
    <>
      <span className="flex items-center gap-2">
        <ProjectDot color={project.color} />
        <span className="shrink-0 text-sm text-muted-foreground">{key}</span>
        <span className="min-w-0 truncate font-medium">{title}</span>
        <span className="ml-auto flex max-w-2/5 shrink-0 items-center gap-1.5 text-muted-foreground">
          {!project.isArchived && <StatusMark category={category} />}
          <span className="truncate">
            {project.isArchived ? "Archived" : status}
          </span>
        </span>
      </span>
      {excerpt && (
        <span className="line-clamp-2 text-sm text-muted-foreground">
          {PLACES[foundIn]}:{" "}
          {excerpt.map(({ text, isMatch }, i) =>
            isMatch ? (
              <mark
                key={i}
                className="bg-transparent font-medium text-foreground"
              >
                {text}
              </mark>
            ) : (
              text
            ),
          )}
        </span>
      )}
    </>
  );
}
