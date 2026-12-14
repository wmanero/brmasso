import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { ClientDuplicateChecks } from '../lib/clientDuplicates'
import { Toast } from './Toast'

type ClientDuplicateToastProps = {
  checks: ClientDuplicateChecks
  open: boolean
}

export function ClientDuplicateToast({ checks, open }: ClientDuplicateToastProps) {
  const toast = useMemo(() => {
    if (checks.existingByNameEmail) {
      const match = checks.existingByNameEmail
      return {
        variant: 'warning' as const,
        body: (
          <>
            Já existe um cliente com este nome e e-mail:{' '}
            <Link
              to={`/clientes/${match.id}`}
              className="font-semibold underline underline-offset-2"
            >
              {match.full_name}
            </Link>
          </>
        ),
      }
    }
    if (checks.existingByEmail) {
      const match = checks.existingByEmail
      return {
        variant: 'error' as const,
        body: (
          <>
            E-mail já cadastrado para {match.full_name}.{' '}
            <Link to={`/clientes/${match.id}`} className="font-semibold underline underline-offset-2">
              Ver ficha
            </Link>
          </>
        ),
      }
    }
    if (checks.existingByPhone) {
      const match = checks.existingByPhone
      return {
        variant: 'error' as const,
        body: (
          <>
            Telefone já cadastrado para {match.full_name}.{' '}
            <Link to={`/clientes/${match.id}`} className="font-semibold underline underline-offset-2">
              Ver ficha
            </Link>
          </>
        ),
      }
    }
    return null
  }, [checks])

  return (
    <Toast open={open && toast !== null} variant={toast?.variant ?? 'error'}>
      {toast?.body}
    </Toast>
  )
}