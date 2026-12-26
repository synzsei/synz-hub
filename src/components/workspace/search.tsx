"use client";

import { Dialog } from "@base-ui/react/dialog";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { animate } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Glide, GlideItem } from "@/components/glide";
import { ProjectDot } from "@/components/project/project-color";
import { StatusMark } from "@/components/project/status-mark";
import { Button } from "@/components/ui/button";
import { Growing } from "@/components/ui/growing";
import { Input } from "@/components/ui/input";
import { backdrop } from "@/components/ui/popup";
import { apiPaths } from "@/lib/api-paths";
import { motionSpring } from "@/lib/motion";
import { type Opener, openerOf } from "@/lib/opener";
import { isSearchShortcut, wasSearchAsked } from "@/lib/search-shortcut";
import { searchWords } from "@/lib/search-words";
import { useDebounced } from "@/lib/use-debounced";
import { read } from "@/lib/use-live";
import { cn } from "@/lib/utils";
import type { SearchResult } from "@/server/data/search";

const never = () => () => {};
/** Whether React doesn't run yet, so nothing listens. */
const useIsStarting = () =>
  useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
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
  const [opener, setOpener] = useState<Opener>();
  const button = useRef<HTMLButtonElement>(null);
  const isApple = useIsApple();
  const isStarting = useIsStarting();

  useEffect(() => {
    if (isOpen) return;
    const open = () => {
      const had = document.activeElement;
      setOpener(
        openerOf(button.current, had === document.body ? undefined : had),
      );
      setIsOpen(true);
    };
    const listen = (event: globalThis.KeyboardEvent) => {
      if (!isSearchShortcut(event)) return;
      // Browsers use it for their own search.
      event.preventDefault();
      open();
    };
    if (wasSearchAsked(button.current!)) open();
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [isOpen]);

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(isOpen) => {
        if (isOpen) setOpener(openerOf(button.current));
        setIsOpen(isOpen);
      }}
    >
      <Dialog.Trigger
        ref={button}
        data-starting={isStarting || undefined}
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
        <Dialog.Backdrop
          className={cn(
            backdrop,
            "transition-opacity data-closed:pointer-events-none data-ending-style:opacity-0 data-starting-style:opacity-0",
          )}
        />
        <SearchPopup
          linkName={linkName}
          opener={opener}
          onClose={() => setIsOpen(false)}
        />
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

function SearchPopup({
  linkName,
  opener,
  onClose,
}: {
  linkName: string;
  opener?: Opener;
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
  const isReady = isAsking && data && !isPlaceholderData;
  const found = useMemo<Found>(() => {
    const results = (isAsking && data) || [];
    const isNothing = isReady && results.length === 0;
    return { results, nothingFor: isNothing ? query : undefined };
  }, [isAsking, data, isReady, query]);
  const { results } = found;
  const active = Math.min(chosen, results.length - 1);
  const { place, leaving } = useSmoothHeight(found);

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
    <Dialog.Popup
      render={(props, { open }) => (
        <Growing
          isOpen={open}
          opener={opener}
          behind={
            leaving && (
              <div
                inert
                aria-hidden
                style={{ top: leaving.below }}
                className="absolute inset-x-0 bottom-0 overflow-hidden"
              >
                <div
                  style={{ top: leaving.top - leaving.below }}
                  className="absolute inset-x-0 px-2"
                >
                  <Results linkName={linkName} found={leaving.found} />
                </div>
              </div>
            )
          }
          {...props}
        />
      )}
      className="fixed top-[10dvh] left-1/2 z-50 max-h-[80dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2"
    >
      <Dialog.Title className="sr-only">Search this Workspace</Dialog.Title>
      <div className="flex min-h-0 flex-col p-2">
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
        <div ref={place} className="flex min-h-0 flex-col">
          <Results
            linkName={linkName}
            found={found}
            id={id}
            active={active}
            onPoint={setChosen}
            onOpen={onClose}
          />
        </div>
      </div>
    </Dialog.Popup>
  );
}

/** What a search found, or what it found nothing for. */
type Found = { results: SearchResult[]; nothingFor?: string };

/**
 * Lets the popup get as high as its results, which go in `place`. While it gets
 * lower, the earlier ones stay behind the new ones, or it would have a gap.
 */
function useSmoothHeight(found: Found) {
  const place = useRef<HTMLDivElement>(null);
  const last = useRef<{ found: Found; height: number }>(undefined);
  /** What's left of the height to go. */
  const rest = useRef(0);
  const glide = useRef<{ stop: () => void }>(undefined);
  const [leaving, setLeaving] = useState<{
    found: Found;
    top: number;
    below: number;
  }>();

  useLayoutEffect(() => {
    const popup = place.current!.closest<HTMLElement>(".growing")!;
    const height = popup.offsetHeight;
    const before = last.current;
    last.current = { found, height };
    if (!before || before.height === height) return;

    const drawn = before.height - rest.current;
    const show = (left: number) => {
      rest.current = left;
      popup.style.setProperty("--rest", `${left}px`);
    };
    glide.current?.stop();
    const spring = motionSpring();
    if (spring.duration === 0) return show(0);
    show(height - drawn);
    glide.current = animate(height - drawn, 0, {
      ...spring,
      onUpdate: show,
      onComplete: () => setLeaving(undefined),
    });

    const top = place.current!.offsetTop;
    const below = place.current!.offsetParent!.clientHeight;
    setLeaving((leaving) =>
      height > drawn
        ? undefined
        : // Those before may still show below the last ones.
          leaving && drawn > before.height
          ? { ...leaving, below }
          : { found: before.found, top, below },
    );
  }, [found]);
  useEffect(() => () => glide.current?.stop(), []);

  return { place, leaving };
}

function Results({
  linkName,
  found: { results, nothingFor },
  id,
  active,
  onPoint,
  onOpen,
}: {
  linkName: string;
  found: Found;
  /** Without one, these are the results that are about to go. */
  id?: string;
  active?: number;
  onPoint?: (at: number) => void;
  onOpen?: () => void;
}) {
  return (
    <>
      {nothingFor !== undefined && (
        <p className="px-2.5 py-2 text-muted-foreground">
          Nothing found for “{nothingFor}”.
        </p>
      )}
      <Glide
        id={id && `${id}-results`}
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
                id={id && `${id}-${i}`}
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                prefetch={false}
                href={hrefOf(linkName, result)}
                onClick={onOpen}
                // Not when it comes under the mouse because the list scrolls.
                onPointerMove={() => onPoint?.(i)}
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
