import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { updateJiraCredentials, testJiraCredentials } from '../api/client'
import { KeyRound, Save, CheckCircle, AlertCircle, Wifi, User, Mail, Shield } from 'lucide-react'
import clsx from 'clsx'

function InfoField({ label, value }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-sm text-gray-800">{value || '—'}</p>
    </div>
  )
}

export default function MyProfile() {
  const { user, setUser } = useAuth()

  const [jiraEmail, setJiraEmail] = useState(user?.jira_email || '')
  const [jiraToken, setJiraToken] = useState('')
  const [saving, setSaving]       = useState(false)
  const [testing, setTesting]     = useState(false)
  const [saveMsg, setSaveMsg]     = useState('')
  const [testMsg, setTestMsg]     = useState('')
  const [testOk, setTestOk]       = useState(null)
  const [error, setError]         = useState('')

  const hasCredentials = !!(user?.jira_email)

  const handleTest = async () => {
    if (!jiraEmail || !jiraToken) {
      setTestMsg('Completá el email y el token antes de probar.')
      setTestOk(false)
      return
    }
    setTesting(true)
    setTestMsg('')
    setTestOk(null)
    try {
      await testJiraCredentials({ jira_email: jiraEmail, jira_api_token: jiraToken })
      setTestMsg('Conexión exitosa con Jira.')
      setTestOk(true)
    } catch (e) {
      setTestMsg(e.response?.data?.detail || 'No se pudo conectar a Jira. Verificá el email y el token.')
      setTestOk(false)
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (!jiraEmail || !jiraToken) {
      setError('Completá el email y el token API antes de guardar.')
      return
    }
    setSaving(true)
    setError('')
    setSaveMsg('')
    try {
      const res = await updateJiraCredentials({ jira_email: jiraEmail, jira_api_token: jiraToken })
      setUser(res.data)
      setJiraToken('')   // clear the token field after save for security
      setSaveMsg('Credenciales guardadas correctamente.')
      setTimeout(() => setSaveMsg(''), 4000)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error guardando credenciales')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Mi Perfil</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Información de tu cuenta y credenciales personales de Jira</p>
      </div>

      {/* User info card */}
      <div className="card space-y-4">
        <div className="flex items-center gap-3 pb-2 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
            <User size={20} className="text-indigo-600" />
          </div>
          <div>
            <p className="font-semibold text-gray-800">{user?.full_name || user?.username}</p>
            <p className="text-xs text-indigo-600 font-medium">Personal IT</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <InfoField label="Usuario"     value={user?.username} />
          <InfoField label="Email"       value={user?.email} />
          <InfoField label="Nombre"      value={user?.full_name} />
          <InfoField label="Rol"         value="Personal IT" />
        </div>
      </div>

      {/* Jira credentials card */}
      <div className="border border-indigo-200 rounded-xl bg-indigo-50/30 p-5 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
            <KeyRound size={18} className="text-indigo-600" />
          </div>
          <div>
            <p className="font-semibold text-indigo-800">Credenciales personales de Jira</p>
            <p className="text-xs text-indigo-600 mt-0.5">
              Las llamadas a Jira se harán con tu nombre de usuario. Esto garantiza que cualquier acción quede registrada bajo tu identidad.
            </p>
          </div>
        </div>

        {/* Current status */}
        <div className={clsx(
          'flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg',
          hasCredentials ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
        )}>
          {hasCredentials ? <CheckCircle size={13} /> : <AlertCircle size={13} />}
          {hasCredentials
            ? `Token configurado · Email: ${user.jira_email}`
            : 'Sin credenciales configuradas — ingresá tu email y token de Jira'}
        </div>

        {/* Form fields */}
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email de Jira
            </label>
            <input
              type="email"
              value={jiraEmail}
              onChange={(e) => setJiraEmail(e.target.value)}
              placeholder="tu@email.com"
              className="input text-sm"
            />
            <p className="text-xs text-gray-400 mt-1">El email con el que iniciás sesión en Jira (normalmente tu email corporativo).</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Token API de Jira
            </label>
            <input
              type="password"
              value={jiraToken}
              onChange={(e) => setJiraToken(e.target.value)}
              placeholder={hasCredentials ? '••••••••  (dejar vacío mantiene el actual)' : 'Pegá tu token aquí'}
              className="input text-sm"
            />
            <p className="text-xs text-gray-400 mt-1">
              Generá tu token en{' '}
              <a
                href="https://id.atlassian.com/manage-profile/security/api-tokens"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-500 hover:underline"
              >
                id.atlassian.com → API tokens
              </a>
              . El token no se muestra después de guardado.
            </p>
          </div>
        </div>

        {/* Test connection */}
        {testMsg && (
          <div className={clsx(
            'flex items-center gap-2 text-sm px-3 py-2 rounded-lg',
            testOk ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          )}>
            {testOk ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            {testMsg}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-red-100 text-red-700">
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        {saveMsg && (
          <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-green-100 text-green-700">
            <CheckCircle size={14} />
            {saveMsg}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleTest}
            disabled={testing || saving}
            className="btn-secondary flex items-center gap-2 text-sm disabled:opacity-60"
          >
            <Wifi size={15} />
            {testing ? 'Probando...' : 'Probar conexión'}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || testing}
            className="btn-primary flex items-center gap-2 text-sm disabled:opacity-60"
          >
            <Save size={15} />
            {saving ? 'Guardando...' : 'Guardar credenciales'}
          </button>
        </div>
      </div>

      {/* Info note */}
      <div className="flex items-start gap-3 p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600">
        <Shield size={16} className="text-gray-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-gray-700 mb-0.5">Privacidad y seguridad</p>
          <p>Tu token API se almacena de forma segura y nunca se expone en la interfaz. Solo se usa para autenticar las llamadas a Jira en tu nombre.</p>
        </div>
      </div>
    </div>
  )
}
