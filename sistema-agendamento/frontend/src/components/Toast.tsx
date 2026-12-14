import type { ReactNode } from 'react'

export type ToastVariant = 'error' | 'warning' | 'success'

const variantClass: Record<ToastVariant, string> = {
  error: 'border-red-200 bg-red-50 text-red-950 shadow-red-900/10',
  warning: 'border-amber-200 bg-amber-50 text-amber-950 shadow-amber-900/10',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-950 shadow-emerald-900/10',
}

type ToastProps = {
  open: boolean
  variant: ToastVariant
  children: ReactNode
}

export function Toast({ open, variant, children }: ToastProps) {
  if (!open) return null

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`pointer-events-auto fixed left-1/2 z-[70] w-[min(100%-1.5rem,22rem)] -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm leading-snug shadow-lg ${variantClass[variant]} bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-6`}
    >
      {children}
    </div>
  )
}