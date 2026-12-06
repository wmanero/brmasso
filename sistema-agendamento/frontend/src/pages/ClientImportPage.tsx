import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import type { ClientImportResult } from '../types'

export function ClientImportPage() {
  const { token } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ClientImportResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function downloadTemplate() {
    if (!token) return
    try {
      await api.downloadClientImportTemplate(token)
    } catch {
      setError('Nao foi possivel baixar o modelo')
    }
  }

  async function downloadExport() {
    if (!token) return
    try {
      await api.downloadClientsExport(token)
    } catch {
      setError('Nao foi possivel exportar clientes')
    }
  }

  async function runImport(dryRun: boolean) {
    if (!token || !file) return
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const result = await api.importClients(token, file, dryRun)
      if (dryRun) {
        setPreview(result)
      } else {
        setPreview(result)
        setSuccess(`${result.created} cliente(s) importado(s) com sucesso`)
        setFile(null)
        if (inputRef.current) inputRef.current.value = ''
      }
    } catch (err) {
      setPreview(null)
      setError(err instanceof ApiError ? err.message : 'Erro na importacao')
    } finally {
      setLoading(false)
    }
  }

  const canConfirm = preview !== null && preview.ready_to_create > 0 && !loading

  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold lg:text-2xl">Importar clientes</h2>
        <p className="mt-1 text-sm text-zinc-600 lg:text-base">
          Envie uma planilha CSV ou Excel (.xlsx). Primeiro valide; depois confirme a importacao.
        </p>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-900">Formato esperado</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => downloadExport()}
              className="cursor-pointer text-sm font-medium text-violet-700 underline underline-offset-2 decoration-violet-400 hover:text-violet-900 hover:decoration-violet-700"
            >
              Exportar clientes (CSV)
            </button>
            <button
              type="button"
              onClick={() => downloadTemplate()}
              className="cursor-pointer text-sm font-medium text-violet-700 underline underline-offset-2 decoration-violet-400 hover:text-violet-900 hover:decoration-violet-700"
            >
              Baixar modelo CSV
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-zinc-600">
          Linha 1 = cabecalhos. Colunas obrigatorias:{' '}
          <span className="font-medium text-zinc-800">nome</span>,{' '}
          <span className="font-medium text-zinc-800">telefone</span>. Opcionais: email, data_nascimento,
          observacoes.
        </p>
        <details className="mt-3 text-sm text-zinc-600">
          <summary className="cursor-pointer font-medium text-violet-800">Mais detalhes</summary>
          <ul className="mt-2 list-inside list-disc space-y-1 pl-1">
            <li>CSV em UTF-8, separador ; ou , (Excel Brasil costuma usar ;).</li>
            <li>
              Telefone com ou sem mascara. Linhas com o mesmo <strong>nome</strong> e <strong>e-mail</strong> que um
              cliente ja cadastrado (ou repetidas na planilha) sao ignoradas.
            </li>
            <li>Data: DD/MM/AAAA ou AAAA-MM-DD.</li>
            <li>Limite: 5 MB e ate 2000 linhas por arquivo.</li>
          </ul>
        </details>
      </section>

      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
        <label className="block text-sm font-medium text-zinc-800">
          Arquivo
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="mt-2 block w-full text-sm text-zinc-700 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-violet-900"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setPreview(null)
              setSuccess('')
              setError('')
            }}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!file || loading}
            onClick={() => runImport(true)}
            className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {loading ? 'Processando…' : 'Validar planilha'}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => runImport(false)}
            className="rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            Confirmar importacao
          </button>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {success ? <p className="text-sm text-green-700">{success}</p> : null}
      </section>

      {preview ? (
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:p-6">
          <h3 className="text-sm font-semibold text-zinc-900">
            {preview.dry_run ? 'Resultado da validacao' : 'Resultado da importacao'}
          </h3>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-zinc-500">Linhas</dt>
              <dd className="font-semibold text-zinc-900">{preview.total_rows}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">{preview.dry_run ? 'A importar' : 'Importados'}</dt>
              <dd className="font-semibold text-green-700">
                {preview.dry_run ? preview.ready_to_create : preview.created}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Ignorados</dt>
              <dd className="font-semibold text-amber-700">{preview.skipped}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Com erro</dt>
              <dd className="font-semibold text-red-600">{preview.failed}</dd>
            </div>
          </dl>

          {preview.preview.length > 0 ? (
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-800">Amostra (primeiras linhas validas)</p>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-sm">
                {preview.preview.map((row) => (
                  <li key={row.row} className="px-3 py-2">
                    <span className="text-zinc-500">L{row.row}</span> — {row.full_name} · {row.phone}
                    {row.email ? ` · ${row.email}` : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {preview.issues.length > 0 ? (
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-800">Linhas ignoradas ou com erro</p>
              <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
                {preview.issues.map((issue) => (
                  <li
                    key={`${issue.row}-${issue.kind}-${issue.message}`}
                    className={issue.kind === 'error' ? 'text-red-700' : 'text-amber-800'}
                  >
                    Linha {issue.row}: {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <Link to="/clientes" className="inline-block text-sm font-medium text-violet-700 hover:text-violet-900">
        ← Voltar para clientes
      </Link>
    </div>
  )
}