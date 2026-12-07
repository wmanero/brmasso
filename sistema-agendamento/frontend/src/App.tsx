import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AgendaPage } from './pages/AgendaPage'
import { ClientDetailPage } from './pages/ClientDetailPage'
import { BirthdaysPage } from './pages/BirthdaysPage'
import { ClientImportPage } from './pages/ClientImportPage'
import { ClientsPage } from './pages/ClientsPage'
import { LoginPage } from './pages/LoginPage'
import { AccountPage } from './pages/AccountPage'
import { RemindersPage } from './pages/RemindersPage'
import { ReportsPage } from './pages/ReportsPage'
import { ReportMonthAppointmentsPage } from './pages/ReportMonthAppointmentsPage'
import { NewAppointmentPage } from './pages/NewAppointmentPage'
import { ServicesPage } from './pages/ServicesPage'
import { SupportPage } from './pages/SupportPage'
import { UsersPage } from './pages/UsersPage'

function ProtectedRoutes() {
  const { token, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-zinc-500">
        Carregando sessão…
      </div>
    )
  }
  if (!token) {
    return <Navigate to="/login" replace />
  }
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<AgendaPage />} />
        <Route path="lembretes" element={<RemindersPage />} />
        <Route path="clientes" element={<ClientsPage />} />
        <Route path="clientes/importar" element={<ClientImportPage />} />
        <Route path="aniversariantes" element={<BirthdaysPage />} />
        <Route path="clientes/:id" element={<ClientDetailPage />} />
        <Route path="servicos" element={<ServicesPage />} />
        <Route path="novo-agendamento" element={<NewAppointmentPage />} />
        <Route path="conta" element={<AccountPage />} />
        <Route path="suporte" element={<SupportPage />} />
        <Route path="usuarios" element={<UsersPage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="relatorios/agendamentos" element={<ReportMonthAppointmentsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
