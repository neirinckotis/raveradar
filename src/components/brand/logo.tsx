import {
  BARS_PATH,
  ICON_VIEWBOX,
  LOGO_VIEWBOX,
  WORDMARK_REGULAR_PATH,
  WORDMARK_BOLD_PATH,
  WORDMARK_TRANSFORM,
} from "./logo-paths";

type LogoTone = "brand" | "white" | "black";

const iconFill: Record<LogoTone, string> = {
  brand: "var(--color-lime)",
  white: "var(--color-white)",
  black: "var(--color-midnight)",
};
const textFill: Record<LogoTone, string> = {
  brand: "var(--color-white)",
  white: "var(--color-white)",
  black: "var(--color-midnight)",
};

type Props = {
  tone?: LogoTone;
  className?: string;
  /** Accessible label. Pass an empty string when the logo is decorative. */
  title?: string;
};

/** Full horizontal logo: four-bar icon + raves.be wordmark. */
export function Logo({ tone = "brand", className, title = "raves.be" }: Props) {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <path fill={iconFill[tone]} d={BARS_PATH} />
      <g fill={textFill[tone]} transform={WORDMARK_TRANSFORM}>
        <path d={WORDMARK_BOLD_PATH} />
        <path d={WORDMARK_REGULAR_PATH} />
      </g>
    </svg>
  );
}

/** Four-bar icon without wordmark. Always exactly four bars. */
export function LogoIcon({ tone = "brand", className, title = "raves.be" }: Props) {
  return (
    <svg
      viewBox={ICON_VIEWBOX}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <path fill={iconFill[tone]} d={BARS_PATH} />
    </svg>
  );
}
