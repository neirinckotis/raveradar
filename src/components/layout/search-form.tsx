import Form from "next/form";
import { SearchIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Search by event, artist or location. Submits to /discover?q=… */
export function SearchForm({
  compact = false,
  size = "md",
  className,
  defaultValue,
}: {
  compact?: boolean;
  size?: "md" | "lg";
  className?: string;
  defaultValue?: string;
}) {
  return (
    <Form action="/discover" role="search" className={cn("relative", className)}>
      <label htmlFor={compact ? "q-compact" : `q-${size}`} className="sr-only">
        Search events, artists or locations
      </label>
      <SearchIcon
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-silver",
          size === "lg" ? "size-5 left-4" : "size-4",
        )}
      />
      <input
        id={compact ? "q-compact" : `q-${size}`}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={compact ? "Search events" : "Search events, artists or locations"}
        autoComplete="off"
        className={cn(
          "w-full rounded-md border border-line bg-surface text-white placeholder:text-silver/80 transition-colors hover:border-line-strong focus:border-lime focus:outline-none",
          compact && "h-9 pl-9 pr-3 text-sm",
          !compact && size === "md" && "h-11 pl-9 pr-3 text-[15px]",
          !compact && size === "lg" && "h-14 pl-12 pr-32 text-base",
        )}
      />
      {size === "lg" && !compact && (
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 h-11 -translate-y-1/2 rounded-md bg-lime px-5 font-medium text-midnight transition-colors hover:bg-lime-hover"
        >
          Search
        </button>
      )}
    </Form>
  );
}
