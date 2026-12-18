import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LogoIcon } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { LogoLoader } from "@/components/ui/logo-loader";

/** Centered card used by the login, register and password pages. */
export function AuthCard({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex justify-center px-4 py-12 sm:py-20">
      <div className="w-full max-w-md">
        <LogoIcon className="h-9 w-auto" title="" />
        <h1 className="mt-6 text-4xl font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-3 text-silver">{intro}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-silver">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, id, className, ...props }: ComponentProps<"input"> & { label: string; hint?: string; id: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className="h-12 rounded-md border border-line-strong bg-surface px-4 text-white placeholder:text-silver/70 hover:border-silver focus:border-lime focus:outline-none"
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-silver">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  pending,
  children,
  className,
  name,
  value,
}: {
  pending: boolean;
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
}) {
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={pending} className={buttonClasses({ size: "lg", className: cn("w-full", className) })}>
      {pending ? (
        <>
          <LogoLoader size={18} label="" tone="current" /> Even geduld…
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormMessage({ tone = "error", children }: { tone?: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        tone === "error" ? "border-danger/40 bg-danger/10 text-white" : "border-lime/40 bg-lime/10 text-white",
      )}
    >
      {children}
    </p>
  );
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className={cn("font-medium text-lime underline-offset-4 hover:underline", props.className)} />;
}
