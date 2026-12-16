import { Tag } from "@/components/ui/tag";

/** Shown wherever demo events are listed (masterprompt §19). */
export function DemoNotice() {
  return (
    <p className="mb-6 flex items-start gap-3 rounded-md border border-line bg-surface px-4 py-3 text-sm text-silver">
      <Tag tone="demo" className="mt-px">
        Demo
      </Tag>
      <span>These are fictional demo events used to preview the design. Real events will appear once the event database is live.</span>
    </p>
  );
}
