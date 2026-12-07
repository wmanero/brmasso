type Props = {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const sizeClass: Record<NonNullable<Props['size']>, string> = {
  sm: 'h-9 max-w-[min(100%,11rem)]',
  md: 'h-14 max-w-[min(100%,14rem)]',
  lg: 'h-20 max-w-[min(100%,20rem)]',
}

export function EspacoBrandLogo({ className = '', size = 'md' }: Props) {
  return (
    <img
      src="/logo_espaco_sem_fundo.png"
      alt="Espaço Bárbara Rodrigues — Massoterapia & Spa"
      className={`w-auto object-contain ${sizeClass[size]} ${className}`.trim()}
      width={380}
      height={88}
      decoding="async"
    />
  )
}