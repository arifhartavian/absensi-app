import AdminDashboard from './components/AdminDashboard'
import EmployeeDashboard from './components/EmployeeDashboard'
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-xl shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-slate-800">Absensi Karyawan</h1>
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              placeholder="••••••••"
            />
          </div>
          <button
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 max-w-5xl mx-auto">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm mb-4">
        <div>
          <p className="font-semibold text-slate-800">{profile?.full_name || 'Memuat...'}</p>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 uppercase">
            {profile?.role || '...'}
          </span>
          {profileError && <p className="text-xs text-red-600 mt-1">{profileError}</p>}
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-red-600 hover:underline"
        >
          Keluar
        </button>
      </div>
      {profile?.role === 'employee' && <EmployeeDashboard session={session} />}
      {profile?.role === 'admin' && <AdminDashboard />}
        <div className="bg-white p-5 rounded-xl shadow-sm text-sm text-slate-600">
          Menu Dashboard & Rekap Admin akan kita pasang di Tahap 4.
        </div>
      
    </div>
  )
}