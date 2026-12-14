import type { ChangeEvent, FormEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'

type Category = 'bug' | 'improvement' | 'other'

const MAX_SUPPORT_IMAGES = 5
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const CATEGORY_OPTIONS: Array<{ value: Category; label: string; hint: string }> = [
  { value: 'bug', label: 'Bug / algo quebrou', hint: 'Descreva o que tentou fazer e o que aconteceu.' },
  {
    value: 'improvement',
    label: 'Sugestão de melhoria',
    hint: 'Ideias para facilitar o dia a dia na agenda.',
  },
  { value: 'other', label: 'Outro assunto', hint: 'Dúvidas sobre o sistema ou pedido de ajuda.' },
]

export function SupportPage() {
  const { token, user } = useAuth()
  const [category, setCategory] = useState<Category>('bug')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [images, setImages] = useState<File[]>([])
  const [imageError, setImageError] = useState<string | null>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const previewUrls = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images])

  useEffect(() => {
    return () => {
      for (const url of previewUrls) URL.revokeObjectURL(url)
    }
  }, [previewUrls])

  useEffect(() => {
    if (!success && !error) return
    feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [success, error])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    if (imageError) return
    setSubmitting(true)
    setSuccess('')
    setError('')
    try {
      const result = await api.sendSupportTicket(
        token,
        {
          category,
          subject: subject.trim(),
          message: message.trim(),
          page_url: typeof window !== 'undefined' ? window.location.href : null,
        },
        images,
      )
      setSuccess(result.message)
      setSubject('')
      setMessage('')
      setCategory('bug')
      setImages([])
      setImageError(null)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503) {
          setError(
            'O envio por e-mail ainda não está disponível neste ambiente. Avise a equipe de TI ou tente mais tarde.',
          )
        } else if (err.status === 502) {
          setError(err.message || 'O e-mail não foi entregue ao suporte. Tente novamente em alguns minutos.')
        } else {
          setError(err.message || 'Não foi possível enviar. Tente novamente.')
        }
      } else {
        setError('Não foi possível enviar. Verifique sua conexão e tente novamente.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const showFeedback = Boolean(success || error)

  function clearFeedback() {
    setSuccess('')
    setError('')
  }

  function addImages(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    clearFeedback()
    setImageError(null)
    const next: File[] = [...images]
    for (const file of Array.from(fileList)) {
      if (next.length >= MAX_SUPPORT_IMAGES) {
        setImageError(`Máximo de ${MAX_SUPPORT_IMAGES} imagens por envio.`)
        break
      }
      const type = file.type.split(';')[0].toLowerCase()
      if (!ALLOWED_IMAGE_TYPES.has(type)) {
        setImageError('Use apenas imagens JPEG, PNG, WebP ou GIF.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setImageError('Cada imagem pode ter no máximo 5 MB.')
        continue
      }
      next.push(file)
    }
    setImages(next)
  }

  function handleImagesChange(e: ChangeEvent<HTMLInputElement>) {
    addImages(e.target.files)
    e.target.value = ''
  }

  function removeImage(index: number) {
    clearFeedback()
    setImageError(null)
    setImages((prev) => prev.filter((_, i) => i !== index))
  }

  const categoryHint = CATEGORY_OPTIONS.find((opt) => opt.value === category)?.hint ?? ''

  return (
    <div className="mx-auto max-w-lg space-y-6 lg:max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Suporte</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Envie bugs, ideias ou dúvidas para a equipe de desenvolvimento. Resposta pelo e-mail{' '}
          <span className="font-medium text-zinc-800">{user?.email}</span> quando necessário.
        </p>
        <Link to="/conta" className="mt-2 inline-block text-sm font-medium text-violet-700 hover:text-violet-900">
          ← Voltar para minha conta
        </Link>
      </div>

      {showFeedback ? (
        <div ref={feedbackRef}>
          {success ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-4 shadow-sm"
            >
              <p className="text-base font-semibold text-emerald-950">E-mail enviado ao suporte</p>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900">{success}</p>
              {user?.email ? (
                <p className="mt-2 text-xs text-emerald-800">
                  Confirmação vinculada ao e-mail <span className="font-medium">{user.email}</span>.
                </p>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-4 shadow-sm"
            >
              <p className="text-base font-semibold text-red-950">Não foi possível enviar</p>
              <p className="mt-2 text-sm leading-relaxed text-red-900">{error}</p>
              <p className="mt-2 text-xs text-red-800">
                Se o problema continuar, copie a mensagem que escreveu e envie manualmente para a equipe de suporte.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        aria-busy={submitting}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:p-6"
      >
        <label className="block text-sm">
          Tipo de mensagem
          <select
            value={category}
            disabled={submitting}
            onChange={(e) => {
              clearFeedback()
              setCategory(e.target.value as Category)
            }}
            className="field-select mt-1 w-full py-2.5"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs leading-relaxed text-zinc-500">{categoryHint}</span>
        </label>

        <label className="block text-sm">
          Assunto resumido
          <input
            required
            minLength={3}
            maxLength={120}
            value={subject}
            onChange={(e) => {
              clearFeedback()
              setSubject(e.target.value)
            }}
            disabled={submitting}
            placeholder="Ex.: Agenda não carrega na segunda-feira"
            className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-3 disabled:opacity-60"
          />
        </label>

        <label className="block text-sm">
          Descrição
          <textarea
            required
            minLength={10}
            maxLength={4000}
            rows={7}
            value={message}
            onChange={(e) => {
              clearFeedback()
              setMessage(e.target.value)
            }}
            disabled={submitting}
            placeholder="Quanto mais detalhes (passos, horário, celular ou computador), mais rápido conseguimos ajudar."
            className="mt-1 w-full resize-y rounded-xl border border-zinc-300 px-3 py-3 disabled:opacity-60"
          />
          <span className="mt-1 block text-xs text-zinc-500">{message.length}/4000 caracteres</span>
        </label>

        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-zinc-900">Imagens (opcional)</span>
            <span className="text-xs text-zinc-500">
              {images.length}/{MAX_SUPPORT_IMAGES}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-500">
            Anexe prints como evidência. As imagens vão somente no e-mail ao suporte — não são salvas no
            servidor.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="sr-only"
            disabled={submitting || images.length >= MAX_SUPPORT_IMAGES}
            onChange={handleImagesChange}
          />
          <button
            type="button"
            disabled={submitting || images.length >= MAX_SUPPORT_IMAGES}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:border-violet-300 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Adicionar imagens
          </button>
          {imageError ? <p className="text-xs text-red-600">{imageError}</p> : null}
          {images.length > 0 ? (
            <ul className="flex flex-wrap gap-3 pt-1">
              {images.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="relative">
                  <img
                    src={previewUrls[index]}
                    alt=""
                    className="h-20 w-20 rounded-xl border border-zinc-200 object-cover"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => removeImage(index)}
                    className="absolute -right-2 -top-2 rounded-full border border-zinc-200 bg-white px-1.5 py-0.5 text-xs font-medium text-zinc-700 shadow-sm hover:bg-red-50 hover:text-red-700"
                    aria-label={`Remover ${file.name}`}
                  >
                    ×
                  </button>
                  <p className="mt-1 max-w-[5rem] truncate text-[10px] text-zinc-500" title={file.name}>
                    {file.name}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Enviando e-mail ao suporte…' : 'Enviar para o suporte'}
        </button>
      </form>
    </div>
  )
}