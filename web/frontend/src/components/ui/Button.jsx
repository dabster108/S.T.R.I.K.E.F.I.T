import { forwardRef } from "react";
import Icon from "./Icon.jsx";

const VARIANTS = {
  primary:
    "border-transparent bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-strong)] active:bg-[var(--accent-strong)] disabled:bg-[var(--accent)]/60",
  secondary:
    "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] active:bg-[var(--bg)]",
  ghost: "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] active:bg-[var(--bg)]",
  danger:
    "border-[var(--border)] bg-[var(--surface)] text-[var(--bad-ink)] hover:border-[var(--bad-line)] hover:bg-[var(--bad-soft)] active:bg-[var(--bad-soft)]",
  dangerSolid: "border-transparent bg-[var(--bad)] text-[var(--on-accent)] hover:bg-[var(--bad)] active:bg-[var(--bad)]",
};

const SIZES = {
  sm: "min-h-9 gap-1.5 rounded-sm px-3 py-1.5 text-sm",
  md: "min-h-10 gap-2 rounded-sm px-4 py-2 text-[0.95rem]",
  lg: "min-h-12 gap-2 rounded-sm px-6 py-3 text-base",
};

export const buttonClass = (variant = "secondary", size = "sm", className = "") =>
  `press inline-flex items-center justify-center border font-semibold disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

const Button = forwardRef(function Button({ variant = "secondary", size = "sm", icon, children, className = "", ...rest }, ref) {
  return (
    <button ref={ref} type="button" className={buttonClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />}
      {children}
    </button>
  );
});

export default Button;
