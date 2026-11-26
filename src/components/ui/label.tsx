import * as React from "react"

import { cn } from "@/lib/utils"

/** `required` appends a red asterisk (visual only — validation lives in each form). */
function Label({
  className,
  required,
  children,
  ...props
}: React.ComponentProps<"label"> & { required?: boolean }) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm font-semibold select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {required ? (
        <span>
          {children}
          <span aria-hidden="true" className="ml-0.5 text-error">
            *
          </span>
        </span>
      ) : (
        children
      )}
    </label>
  )
}

export { Label }
