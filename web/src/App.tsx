import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Icon } from "../../server/providers/types";
import { copyIcon, copyIconWhenKnown, prefetchIcon, type CopyFormat } from "./clipboard";
import { fetchSearch, useSearch } from "./useSearch";

const EXAMPLES = ["aks", "eks", "gke", "s3", "cosmos", "lb"];
const CLOUD_NAMES = { aws: "AWS", azure: "Azure", gcp: "GCP" } as const;
/** Results downloaded and rendered ahead of a copy. The rest are when selected or hovered. */
const PREFETCH_COUNT = 4;
/** Tiles shown before the "+ more" tile, so the top results' images load first. */
const INITIAL_COUNT = 5;
const SOURCE_NAMES = { thesvg: "thesvg", iconify: "Iconify" } as const;
const AS: Record<CopyFormat, string> = { image: "as an image", svg: "as SVG code" };

interface Feedback {
  kind: "copied" | "error";
  message: string;
  iconId: string;
}

/** Number of tiles in the first row of the rendered grid. */
function columnCount(grid: HTMLElement): number {
  const tiles = Array.from(grid.children) as HTMLElement[];
  const top = tiles[0]?.offsetTop;
  return Math.max(1, tiles.filter((tile) => tile.offsetTop === top).length);
}

/** Keeps focus in the search box when anything else is clicked. */
function keepFocus(event: MouseEvent) {
  if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
}

export function App() {
  const [input, setInput] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const inputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const copyCount = useRef(0);

  const query = input.trim();
  const search = useSearch(query, attempt);
  /** False while the shown results belong to an earlier query. */
  const fresh = query !== "" && search.query === query;
  const results = query ? (search.data?.results ?? []) : [];
  const bestCount = search.data?.bestCount ?? 0;
  // Every alias target stays visible, even past INITIAL_COUNT.
  const shownCount = expanded ? results.length : Math.min(results.length, Math.max(INITIAL_COUNT, bestCount));
  const hiddenCount = results.length - shownCount;
  /** The "+ more" tile sits at index shownCount, after the shown icons. */
  const onMoreTile = hiddenCount > 0 && selected === shownCount;
  const lastIndex = hiddenCount > 0 ? shownCount : shownCount - 1;

  useEffect(() => inputRef.current?.focus(), []);

  useEffect(() => {
    setSelected(0);
    setExpanded(false);
    search.data?.results.slice(0, PREFETCH_COUNT).forEach((icon) => prefetchIcon(icon.svgUrl));
  }, [search.data]);

  const selectedUrl = selected < shownCount ? results[selected]?.svgUrl : undefined;
  useEffect(() => {
    if (selectedUrl) prefetchIcon(selectedUrl);
  }, [selectedUrl]);

  useEffect(() => {
    gridRef.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  useEffect(() => {
    if (feedback?.kind !== "copied") return;
    const timer = setTimeout(() => setFeedback(undefined), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);

  function changeQuery(value: string) {
    setInput(value);
    setSelected(0);
    setExpanded(false);
    setFeedback(undefined);
    inputRef.current?.focus();
  }

  async function copy(icon: Icon, format: CopyFormat) {
    // Only the latest copy may report back.
    const id = ++copyCount.current;
    setFeedback(undefined);
    try {
      await copyIcon(icon.svgUrl, format);
      if (id !== copyCount.current) return;
      setFeedback({ kind: "copied", message: `Copied ${icon.title} ${AS[format]}`, iconId: icon.id });
    } catch (error) {
      if (id !== copyCount.current) return;
      const reason = error instanceof Error ? error.message : "The browser refused the write.";
      setFeedback({ kind: "error", message: `Could not copy ${icon.title}. ${reason}`, iconId: icon.id });
    }
  }

  /** Enter pressed before results arrived: copy the top result of the current query. */
  async function copyTopResult(format: CopyFormat) {
    const id = ++copyCount.current;
    setFeedback(undefined);
    let found: Icon | undefined;
    const url = fetchSearch(query).then((data) => {
      found = data.results[0];
      if (!found) throw new Error("No icon found.");
      return found.svgUrl;
    });
    url.catch(() => {}); // Reported through the copy below.
    try {
      await copyIconWhenKnown(url, format);
      if (id !== copyCount.current || !found) return;
      setFeedback({ kind: "copied", message: `Copied ${found.title} ${AS[format]}`, iconId: found.id });
    } catch (error) {
      if (id !== copyCount.current) return;
      const reason = error instanceof Error ? error.message : "The browser refused the write.";
      setFeedback({ kind: "error", message: `Nothing copied. ${reason}`, iconId: "" });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Enter copies an image; Shift+Enter copies the SVG code.
    if (event.key === "Enter") {
      event.preventDefault();
      // Never copy a result that belongs to a previous query.
      if (event.repeat || !query) return;
      if (fresh && onMoreTile) {
        // The selection stays put and lands on the first newly shown icon.
        setExpanded(true);
        return;
      }
      const format: CopyFormat = event.shiftKey ? "svg" : "image";
      const icon = fresh ? results[selected] : undefined;
      if (icon) void copy(icon, format);
      else if (!fresh) void copyTopResult(format);
      return;
    }
    if (event.shiftKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      changeQuery("");
      return;
    }

    const grid = gridRef.current;
    if (!fresh || !grid || results.length === 0) return;
    const last = lastIndex;
    const columns = columnCount(grid);
    const field = event.currentTarget;
    // Left/Right edit the text unless the caret is at the end of it.
    const caretAtEnd = field.selectionStart === field.value.length;

    let next: number;
    if (event.key === "ArrowDown") {
      const hasRowBelow = Math.floor(selected / columns) < Math.floor(last / columns);
      next = hasRowBelow ? Math.min(selected + columns, last) : selected;
    } else if (event.key === "ArrowUp") {
      next = selected >= columns ? selected - columns : selected;
    } else if (event.key === "ArrowRight" && caretAtEnd) {
      next = Math.min(selected + 1, last);
    } else if (event.key === "ArrowLeft" && caretAtEnd && selected > 0) {
      // On the first tile, Left falls through and moves the caret.
      next = selected - 1;
    } else {
      return;
    }
    event.preventDefault();
    setSelected(next);
  }

  const warnings = fresh ? (search.data?.warnings ?? []) : [];
  const suggestions = fresh ? (search.data?.suggestions ?? []) : [];
  const empty = fresh && search.data !== undefined && results.length === 0 && warnings.length === 0;

  return (
    <main onMouseDown={keepFocus}>
      <header>
        <h1>IconLookup</h1>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search icons: aks, s3, cosmos..."
          maxLength={64}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          role="combobox"
          aria-label="Search icons"
          aria-expanded={results.length > 0}
          aria-controls="results"
          aria-activedescendant={fresh && selected <= lastIndex ? `result-${selected}` : undefined}
        />
        <p className="hint">Arrows to select, Enter or click to copy as an image, add Shift for SVG code, Esc to clear.</p>
        <p className={`feedback ${feedback?.kind ?? ""}`} role="status">
          {feedback?.message ?? (query && !fresh ? "Searching..." : "")}
        </p>
      </header>

      {!query && <Chips label="Try" terms={EXAMPLES} onPick={changeQuery} />}

      {fresh && search.error && (
        <div className="notice error" role="alert">
          {search.error}{" "}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setAttempt((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {warnings.map((warning) => (
        <div className="notice warning" key={warning}>
          {warning}{" "}
          <button type="button" tabIndex={-1} onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      ))}

      {empty && <p className="notice">No icons found for "{query}". Try a full service name.</p>}

      {suggestions.length > 0 && warnings.length === 0 && <Chips label="Did you mean" terms={suggestions} onPick={changeQuery} />}

      <ul id="results" ref={gridRef} className={fresh ? "grid" : "grid stale"} role="listbox">
        {results.slice(0, shownCount).map((icon, index) => (
          <li
            key={icon.id}
            id={`result-${index}`}
            role="option"
            aria-selected={index === selected}
            className={index < bestCount ? "tile best" : "tile"}
            title={`Copy ${icon.title}`}
            onMouseEnter={() => prefetchIcon(icon.svgUrl)}
            onClick={(event) => {
              setSelected(index);
              void copy(icon, event.shiftKey ? "svg" : "image");
            }}
          >
            <img loading="lazy" src={icon.svgUrl} alt="" />
            <span className="title">{icon.title}</span>
            <span className="meta">
              {icon.cloud ? CLOUD_NAMES[icon.cloud] : "Generic"} · {icon.license}
            </span>
            <span className="meta">from {SOURCE_NAMES[icon.provider]}</span>
            {feedback?.kind === "copied" && feedback.iconId === icon.id && (
              <span className="badge">Copied</span>
            )}
          </li>
        ))}
        {hiddenCount > 0 && (
          <li
            id={`result-${shownCount}`}
            role="option"
            aria-selected={onMoreTile}
            className="tile more"
            title="Show the remaining results"
            onClick={() => {
              setSelected(shownCount);
              setExpanded(true);
            }}
          >
            <span className="plus" aria-hidden="true">+</span>
            <span className="title">{hiddenCount} more</span>
          </li>
        )}
      </ul>
    </main>
  );
}

function Chips({ label, terms, onPick }: { label: string; terms: string[]; onPick: (term: string) => void }) {
  return (
    <p className="chips">
      <span>{label}:</span>
      {terms.map((term) => (
        <button type="button" tabIndex={-1} key={term} onClick={() => onPick(term)}>
          {term}
        </button>
      ))}
    </p>
  );
}
