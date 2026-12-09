import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { compressImageIfNeeded } from '../lib/imageCompress'

const STATUS_LABEL = {
  pending: { text: 'Menunggu', cls: 'bg-amber-100 text-amber-800' },
  approved: { text: 'Disetujui', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { text: 'Ditolak', cls: 'bg-red-100 text-red-800' },
}

export default function EmployeeDashboard({ session }) {
  const [attendances, setAttendances] = useState([])
  const [leaves, setLeaves] = useState([])
  const [statusMsg, setStatusMsg] = useState('')
  const [busyClock, setBusyClock] = useState(false)
  const [busyLeave, setBusyLeave] = useState(false)

  // Form izin sakit
  const [leaveDate, setLeaveDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [reason, setReason] = useState('')
  const [file, setFile] = useState(null)

  const todayStr = new Date().toLocaleDateString('en-CA')
  const todayIndo = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const todayRecord = attendances.find((a) => a.attendance_date === todayStr)

  useEffect(() => {
    loadMyData()
  }, [])

  async function loadMyData() {
    const { data: attData } = await supabase
      .from('attendances')
      .select('*')
      .eq('user_id', session.user.id)
      .order('attendance_date', { ascending: false })
      .limit(30)
    if (attData) setAttendances(attData)

    const { data: leaveData } = await supabase
      .from('leave_requests')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(20)
    if (leaveData) setLeaves(leaveData)
  }

  function getGPSLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Perangkat Anda tidak mendukung fitur lokasi.'))
        return
      }

      let settled = false
      const guard = setTimeout(() => {
        if (!settled) {
          settled = true
          reject(new Error('Waktu tunggu lokasi habis. Pastikan GPS / Layanan Lokasi di HP aktif.'))
        }
      }, 10000)

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!settled) {
            settled = true
            clearTimeout(guard)
            resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude })
          }
        },
        () => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!settled) {
                settled = true
                clearTimeout(guard)
                resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude })
              }
            },
            () => {
              if (!settled) {
                settled = true
                clearTimeout(guard)
                reject(new Error('Lokasi gagal diambil. Pastikan izin lokasi dan GPS HP sudah aktif.'))
              }
            },
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
          )
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 }
      )
    })
  }

  async function handleClockIn() {
    setBusyClock(true)
    setStatusMsg('')
    try {
      const { lat, lng } = await getGPSLocation()
      const { error } = await supabase.from('attendances').insert({
        user_id: session.user.id,
        attendance_date: todayStr,
        clock_in_lat: lat,
        clock_in_lng: lng,
      })
      if (error) throw error
      setStatusMsg('Absen masuk berhasil dicatat.')
      await loadMyData()
    } catch (err) {
      setStatusMsg('Gagal: ' + err.message)
    }
    setBusyClock(false)
  }

  async function handleClockOut() {
    if (!todayRecord) return
    setBusyClock(true)
    setStatusMsg('')
    try {
      const { lat, lng } = await getGPSLocation()
      const { error } = await supabase
        .from('attendances')
        .update({
          clock_out: new Date().toISOString(),
          clock_out_lat: lat,
          clock_out_lng: lng,
        })
        .eq('id', todayRecord.id)
      if (error) throw error
      setStatusMsg('Absen pulang berhasil dicatat.')
      await loadMyData()
    } catch (err) {
      setStatusMsg('Gagal: ' + err.message)
    }
    setBusyClock(false)
  }

  async function handleLeaveSubmit(e) {
    e.preventDefault()
    if (!file) {
      setStatusMsg('Harap pilih foto atau file PDF surat izin sakit terlebih dahulu.')
      return
    }
    setBusyLeave(true)
    setStatusMsg('')
    try {
      const readyFile = await compressImageIfNeeded(file)
      const safeName = readyFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const filePath = `${session.user.id}/${Date.now()}_${safeName}`

      const { error: uploadError } = await supabase.storage
        .from('surat-izin')
        .upload(filePath, readyFile)
      if (uploadError) throw uploadError

      const { error: insertError } = await supabase.from('leave_requests').insert({
        user_id: session.user.id,
        leave_date: leaveDate,
        reason,
        file_path: filePath,
      })
      if (insertError) throw insertError

      setReason('')
      setFile(null)
      e.target.reset()
      setStatusMsg('Pengajuan izin sakit dan surat berhasil dikirim.')
      await loadMyData()
    } catch (err) {
      setStatusMsg('Gagal kirim izin: ' + err.message)
    }
    setBusyLeave(false)
  }

  const formatTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'

  const formatDateIndo = (dateStr) =>
    new Date(dateStr + 'T00:00:00').toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm border border-blue-200">
          {statusMsg}
        </div>
      )}

      {/* Kartu Absen Hari Ini */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-4">
        <div>
          <h2 className="font-bold text-slate-800">Absensi Hari Ini</h2>
          <p className="text-xs text-slate-500 mt-0.5">{todayIndo}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
          <div>
            <p className="text-slate-500">Jam Masuk</p>
            <p className="font-semibold text-slate-800">{formatTime(todayRecord?.clock_in)}</p>
          </div>
          <div>
            <p className="text-slate-500">Jam Pulang</p>
            <p className="font-semibold text-slate-800">{formatTime(todayRecord?.clock_out)}</p>
          </div>
        </div>
        <div className="flex gap-3">
          {!todayRecord && (
            <button
              onClick={handleClockIn}
              disabled={busyClock}
              className="flex-1 bg-emerald-600 text-white py-3 rounded-lg font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {busyClock ? 'Mengambil Lokasi...' : 'Absen Masuk'}
            </button>
          )}
          {todayRecord && !todayRecord.clock_out && (
            <button
              onClick={handleClockOut}
              disabled={busyClock}
              className="flex-1 bg-amber-600 text-white py-3 rounded-lg font-medium hover:bg-amber-700 disabled:opacity-50"
            >
              {busyClock ? 'Mengambil Lokasi...' : 'Absen Pulang'}
            </button>
          )}
          {todayRecord?.clock_out && (
            <p className="text-sm text-emerald-700 font-medium">Absensi hari ini sudah lengkap.</p>
          )}
        </div>
      </div>

      {/* Form Upload Surat Izin Sakit */}
      <form onSubmit={handleLeaveSubmit} className="bg-white p-5 rounded-xl shadow-sm space-y-4">
        <h2 className="font-bold text-slate-800">Ajukan Izin Sakit</h2>
        <div>
          <label className="block text-sm text-slate-600 mb-1">Tanggal Izin</label>
          <input
            type="date"
            required
            value={leaveDate}
            onChange={(e) => setLeaveDate(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-slate-600 mb-1">Keterangan Sakit</label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Demam, perlu istirahat 1 hari"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-slate-600 mb-1.5">
            Lampiran Surat Dokter / Surat Izin
          </label>
          <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer bg-slate-50 hover:bg-slate-100 transition">
            <span className="text-sm font-medium text-blue-600">
              {file ? 'Ganti File Surat' : 'Ketuk di sini untuk pilih Foto / PDF'}
            </span>
            <span className="text-xs text-slate-500 mt-1 text-center">
              {file ? `File terpilih: ${file.name}` : 'Format: Foto (JPG/PNG) atau PDF'}
            </span>
            <input
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files[0] || null)}
            />
          </label>
        </div>
        <button
          disabled={busyLeave}
          className="w-full bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {busyLeave ? 'Mengirim Surat...' : 'Kirim Izin Sakit'}
        </button>
      </form>

      {/* Riwayat Absensi Saya */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">Riwayat Absensi Saya</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b">
              <tr>
                <th className="py-2">Tanggal</th>
                <th className="py-2">Masuk</th>
                <th className="py-2">Pulang</th>
                <th className="py-2">Lokasi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {attendances.map((item) => (
                <tr key={item.id}>
                  <td className="py-2">{formatDateIndo(item.attendance_date)}</td>
                  <td className="py-2">{formatTime(item.clock_in)}</td>
                  <td className="py-2">{formatTime(item.clock_out)}</td>
                  <td className="py-2">
                    {item.clock_in_lat ? (
                      <a
                        href={`https://maps.google.com/?q=${item.clock_in_lat},${item.clock_in_lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 underline"
                      >
                        Lihat Peta
                      </a>
                    ) : '-'}
                  </td>
                </tr>
              ))}
              {attendances.length === 0 && (
                <tr>
                  <td colSpan="4" className="py-3 text-center text-slate-400">Belum ada data absensi.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Izin Sakit Saya */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">Riwayat Izin Sakit Saya</h2>
        <div className="space-y-2 text-sm">
          {leaves.map((l) => {
            const st = STATUS_LABEL[l.status] || { text: l.status, cls: 'bg-slate-200 text-slate-700' }
            return (
              <div key={l.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium text-slate-800">{formatDateIndo(l.leave_date)}</p>
                  <p className="text-slate-600">{l.reason}</p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${st.cls}`}>
                  {st.text}
                </span>
              </div>
            )
          })}
          {leaves.length === 0 && <p className="text-slate-400">Belum ada pengajuan izin.</p>}
        </div>
      </div>
    </div>
  )
}