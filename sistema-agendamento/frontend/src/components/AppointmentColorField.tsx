type Props = {
  value: string
  onChange: (value: string) => void
  className?: string
  inline?: boolean
}

export function AppointmentColorField({ value, onChange, className = '', inline = false }: Props) {
  if (inline) {
    return (
      <label className={`flex items-center gap-3 text-sm ${className}`}>
        Cor na agenda
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-11 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          pattern="^#[0-9A-Fa-f]{6}$"
          className="w-[5.5rem] rounded-xl border border-zinc-300 px-2 py-2 text-center font-mono text-sm uppercase"
          aria-label="Código hexadecimal da cor"
        />
      </label>
    )
  }

  return (
    <label className={`block text-sm ${className}`}>
      Cor na agenda
      <div className="mt-2 flex items-center gap-3">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-14 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          pattern="^#[0-9A-Fa-f]{6}$"
          className="flex-1 rounded-xl border border-zinc-300 px-3 py-2 font-mono text-sm uppercase"
          aria-label="Código hexadecimal da cor"
        />
        <span
          className="h-10 w-10 shrink-0 rounded-full border border-zinc-200"
          style={{ backgroundColor: value }}
          aria-hidden
        />
      </div>
    </label>
  )
}
