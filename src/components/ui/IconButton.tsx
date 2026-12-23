"use client";

import type { ButtonHTMLAttributes } from "react";

type IconButtonVariant = "ghost" | "primary";
type IconButtonSize = "sm" | "lg";

const sizeClasses: Record<IconButtonSize, string> = {
  sm: "h-8 w-8",
  lg: "h-9 w-9",
};

const variantClasses: Record<IconButtonVariant, string> = {
  ghost:
    "border-transparent text-graphite-300 hover:bg-graphite-800 hover:text-cream-100",
  primary:
    "border-ember-500 bg-ember-500 text-graphite-950 hover:bg-ember-400 hover:text-graphite-950 disabled:hover:bg-ember-500",
};

export function IconButton({
  label,
  className = "",
  variant = "ghost",
  size = "sm",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
}) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500 disabled:cursor-not-allowed disabled:opacity-40 ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
