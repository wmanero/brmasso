type FieldProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  compact?: boolean
}

export function CourtesyField({ checked, onChange, compact = false }: FieldProps) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-2 text-sm ${compact ? '' : 'sm:col-span-2'}`}
      title="Presente do espaço, sem cobrança."
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-zinc-300 accent-violet-700"
      />
      <span className="font-medium text-zinc-900">Cortesia</span>
      {compact ? null : <span className="text-zinc-500">Presente do espaço, sem cobrança.</span>}
    </label>
  )
}

export function CourtesyBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Cortesia: presente do espaço, sem cobrança"
      className={`inline-flex shrink-0 items-center justify-center rounded-md bg-sky-100 text-sky-800 ${
        compact ? 'h-5 w-5' : 'h-6 w-6'
      }`}
      aria-label="Cortesia, sem cobrança"
    >
      <GiftIcon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
    </span>
  )
}

function GiftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M20 12v8a1 1 0 01-1 1H5a1 1 0 01-1-1v-8M2 7h20v5H2V7zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z"
      />
    </svg>
  )
}
