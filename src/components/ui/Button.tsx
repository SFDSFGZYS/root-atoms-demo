"use client";

import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-ember-500 bg-ember-500 text-graphite-950 hover:bg-ember-400 disabled:hover:bg-ember-500",
  secondary:
    "border-graphite-700 bg-graphite-900 text-cream-100 hover:border-graphite-600 hover:bg-graphite-800",
  danger:
    "border-danger/40 bg-danger/10 text-red-200 hover:bg-danger/20",
  ghost:
    "border-transparent bg-transparent text-graphite-300 hover:bg-graphite-800 hover:text-cream-100",
};

export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${className}`}
    />
  );
}
