import { Tag } from "@/components/ui/tag";

/** Shown wherever demo events are listed (masterprompt §19). */
export function DemoNotice({
  text = "Dit zijn fictieve demo-events om het ontwerp te tonen. Echte events verschijnen hier zodra organisatoren ze toevoegen.",
}: {
  text?: string;
}) {
  return (
    <p className="mb-6 flex items-start gap-3 rounded-md border border-line bg-surface px-4 py-3 text-sm text-silver">
      <Tag tone="demo" className="mt-px">
        DEMO
      </Tag>
      <span>{text}</span>
    </p>
  );
}
