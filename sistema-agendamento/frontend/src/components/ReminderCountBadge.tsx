type Props = {
  count: number
  className?: string
}

export function ReminderCountBadge({ count, className = '' }: Props) {
  if (count <= 0) return null
  const label = count > 99 ? '99+' : String(count)

  return (
    <span
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ${className}`}
      aria-label={`${count} lembretes`}
    >
      {label}
    </span>
  )
}