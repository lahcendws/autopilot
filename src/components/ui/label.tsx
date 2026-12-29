"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "inline-flex items-start gap-2 cursor-pointer select-none items-center rounded-md border border-transparent bg-transparent px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 data-[state=on]:accent-zinc-900",
      className
    )}
    {...props}
  />
))
Label.displayName = "Label"

export { Label }
