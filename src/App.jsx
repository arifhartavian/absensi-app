import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import EmployeeDashboard from './components/EmployeeDashboard'
import AdminDashboard from './components/AdminDashboard'

const OFFICE_CODE = 'KANTOR2026' // Ganti dengan kode rahasia kantor Anda

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')

  const [isRegister, setIsRegister] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [officeCode, setOfficeCode] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchProfile(session.user.id)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchProfile(session.user.id)
      else {
        setProfile(null)
        setProfileError('')
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', userId)
      .single()

    if (error) {
      setProfileError(error.message)
    } else {
      setProfileError('')
      setProfile(data)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setInfo('')

    if (isRegister) {
      if (officeCode.trim() !== OFFICE_CODE) {
        setError('Kode kantor salah. Silakan tanyakan kode yang benar ke Admin.')
        setLoading(false)
        return
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      })
      if (error) {
        setError('Pendaftaran gagal: ' + error.message)
      } else if (!data.session) {
        setInfo('Pendaftaran berhasil. Silakan masuk menggunakan email dan kata sandi Anda.')
        setIsRegister(false)
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError('Gagal masuk: ' + error.message)
    }

    setLoading(false)
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-sm bg-white p-6 rounded-2xl shadow-sm space-y-5">
          <h1 className="text-xl font-bold text-center text-slate-800">Absensi Karyawan</h1>

          {/* Tab Switcher Besar agar Mudah Dilihat */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setIsRegister(false)
                setError('')
                setInfo('')
              }}
              className={`py-2 text-sm rounded-lg transition ${
                !isRegister
                  ? 'bg-white text-blue-600 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegister(true)
                setError('')
                setInfo('')
              }}
              className={`py-2 text-sm rounded-lg transition ${
                isRegister
                  ? 'bg-white text-blue-600 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Daftar Karyawan Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-sm text-red-600 bg-red-50 p-2.5 rounded-lg">{error}</p>}
            {info && <p className="text-sm text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">{info}</p>}

            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="Contoh: Budi Santoso"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                placeholder="nama@kantor.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                placeholder="Minimal 6 karakter"
              />
            </div>

            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kode Kantor</label>
                <input
                  type="text"
                  required
                  value={officeCode}
                  onChange={(e) => setOfficeCode(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="Masukkan kode dari Admin"
                />
              </div>
            )}

            <button
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Memproses...' : isRegister ? 'Daftar Sekarang' : 'Masuk'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 max-w-5xl mx-auto">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm mb-4">
        <div>
          <p className="font-semibold text-slate-800">{profile?.full_name || 'Memuat...'}</p>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
            {profile?.role === 'admin' ? 'ADMIN' : profile?.role === 'employee' ? 'KARYAWAN' : '...'}
          </span>
          {profileError && <p className="text-xs text-red-600 mt-1">{profileError}</p>}
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-red-600 font-medium hover:underline"
        >
          Keluar
        </button>
      </div>

      {profile?.role === 'employee' && <EmployeeDashboard session={session} />}
      {profile?.role === 'admin' && <AdminDashboard />}
    </div>
  )
}