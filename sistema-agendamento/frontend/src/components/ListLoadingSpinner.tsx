import { useEffect, useRef } from 'react'

export function ListLoadingSpinner() {
  return (
    <div className="flex justify-center py-4" role="status">
      <span className="sr-only">Carregando</span>
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-200 border-t-violet-700" />
    </div>
  )
}

type SentinelProps = {
  enabled: boolean
  onLoadMore: () => void
  watch?: number
  root?: Element | null
}

export function LoadMoreSentinel({ enabled, onLoadMore, watch = 0, root = null }: SentinelProps) {
  const ref = useRef<HTMLDivElement>(null)
  const onLoadMoreRef = useRef(onLoadMore)
  onLoadMoreRef.current = onLoadMore

  useEffect(() => {
    const node = ref.current
    if (!enabled || !node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMoreRef.current()
      },
      { root, rootMargin: '200px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [enabled, root, watch])

  return <div ref={ref} className="h-px w-full" aria-hidden />
}
