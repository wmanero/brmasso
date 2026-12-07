type Props = {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  /** wordmark: PNG completo (login). compact: emblema + nome (sidebar/mobile). */
  variant?: 'wordmark' | 'compact'
}

const wordmarkSizeClass: Record<NonNullable<Props['size']>, string> = {
  sm: 'h-9 max-w-[min(100%,11rem)]',
  md: 'h-14 max-w-[min(100%,14rem)]',
  lg: 'h-20 w-full max-w-md',
}

const compactIconClass: Record<NonNullable<Props['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
}

const compactTextClass: Record<NonNullable<Props['size']>, string> = {
  sm: 'text-sm',
  md: 'text-[15px]',
  lg: 'text-lg',
}

export function EspacoBrandLogo({ className = '', size = 'md', variant = 'wordmark' }: Props) {
  if (variant === 'compact') {
    return (
      <div className={`flex min-w-0 items-center gap-2.5 ${className}`.trim()}>
        <img
          src="/favicon.png"
          alt=""
          className={`shrink-0 object-contain ${compactIconClass[size]}`}
          width={171}
          height={170}
          decoding="async"
          aria-hidden
        />
        <p className={`min-w-0 font-semibold leading-snug text-zinc-900 ${compactTextClass[size]}`}>
          Espaço Bárbara Rodrigues
        </p>
      </div>
    )
  }

  return (
    <img
      src="/logo_espaco_sem_fundo.png"
      alt="Espaço Bárbara Rodrigues — Massoterapia & Spa"
      className={`w-auto object-contain ${wordmarkSizeClass[size]} ${className}`.trim()}
      width={1536}
      height={1024}
      decoding="async"
    />
  )
}