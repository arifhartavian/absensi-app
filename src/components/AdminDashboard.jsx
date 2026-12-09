import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const STATUS_LABEL = {
  pending: { text: 'Menunggu', cls: 'bg-amber-100 text-amber-800' },
  approved: { text: 'Disetujui', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { text: 'Ditolak', cls: 'bg-red-100 text-red-800' },
}

export default function AdminDashboard() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const [attendances, setAttendances] = useState([])
  const [leaves, setLeaves] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadAllData()
  }, [month])

  async function loadAllData() {
    setLoading(true)
    const startDate = `${month}-01`
    const [year, m] = month.split('-').map(Number)
    const endDate = new Date(year, m, 0).toLocaleDateString('en-CA')

    const { data: attData } = await supabase
      .from('attendances')
      .select('*, profiles(full_name)')
      .gte('attendance_date', startDate)
      .lte('attendance_date', endDate)
      .order('attendance_date', { ascending: false })

    if (attData) setAttendances(attData)

    const { data: leaveData } = await supabase
      .from('leave_requests')
      .select('*, profiles(full_name)')
      .gte('leave_date', startDate)
      .lte('leave_date', endDate)
      .order('created_at', { ascending: false })

    if (leaveData) setLeaves(leaveData)
    setLoading(false)
  }

  async function handleOpenFile(filePath) {
    const { data, error } = await supabase.storage
      .from('surat-izin')
      .createSignedUrl(filePath, 60)
    if (error) {
      alert('Gagal membuka file: ' + error.message)
      return
    }
    window.open(data.signedUrl, '_blank', 'noreferrer')
  }

  async function handleUpdateLeaveStatus(id, newStatus) {
    const { error } = await supabase
      .from('leave_requests')
      .update({ status: newStatus })
      .eq('id', id)
    if (!error) loadAllData()
  }

  const recapMap = {}
  attendances.forEach((a) => {
    const name = a.profiles?.full_name || 'Tanpa Nama'
    if (!recapMap[name]) recapMap[name] = { hadir: 0, izin: 0 }
    recapMap[name].hadir += 1
  })
  leaves.forEach((l) => {
    const name = l.profiles?.full_name || 'Tanpa Nama'
    if (!recapMap[name]) recapMap[name] = { hadir: 0, izin: 0 }
    recapMap[name].izin += 1
  })
  const recapList = Object.entries(recapMap)

  function exportToCSV() {
    const headers = ['Tanggal', 'Nama Karyawan', 'Jam Masuk', 'Lokasi Masuk', 'Jam Pulang', 'Lokasi Pulang']
    const rows = attendances.map((a) => [
      a.attendance_date,
      `"${a.profiles?.full_name || ''}"`,
      a.clock_in ? new Date(a.clock_in).toLocaleTimeString('id-ID') : '-',
      a.clock_in_lat ? `${a.clock_in_lat},${a.clock_in_lng}` : '-',
      a.clock_out ? new Date(a.clock_out).toLocaleTimeString('id-ID') : '-',
      a.clock_out_lat ? `${a.clock_out_lat},${a.clock_out_lng}` : '-',
    ])
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rekap-absensi-${month}.csv`
    link.click()
    URL.revokeObjectURL(url)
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
      {/* Filter Bulan & Tombol Unduh */}
      <div className="bg-white p-4 rounded-xl shadow-sm flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-700">Bulan:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
          />
        </div>
        <button
          onClick={exportToCSV}
          className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700"
        >
          Unduh Rekap (CSV)
        </button>
      </div>

      {/* Ringkasan Rekap Bulanan */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">Rekapan Karyawan ({month})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {recapList.map(([name, stat]) => (
            <div key={name} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm">
              <p className="font-semibold text-slate-800">{name}</p>
              <p className="text-slate-600 mt-1">
                Hadir: <span className="font-bold text-emerald-700">{stat.hadir}</span> hari | Izin:{' '}
                <span className="font-bold text-amber-700">{stat.izin}</span>
              </p>
            </div>
          ))}
          {recapList.length === 0 && <p className="text-sm text-slate-400">Belum ada data di bulan ini.</p>}
        </div>
      </div>

      {/* Tabel Seluruh Absensi */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">
          Catatan Absensi Seluruh Karyawan {loading && '(Memuat...)'}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b">
              <tr>
                <th className="py-2">Tanggal</th>
                <th className="py-2">Karyawan</th>
                <th className="py-2">Masuk</th>
                <th className="py-2">Pulang</th>
                <th className="py-2">Lokasi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {attendances.map((a) => (
                <tr key={a.id}>
                  <td className="py-2">{formatDateIndo(a.attendance_date)}</td>
                  <td className="py-2 font-medium">{a.profiles?.full_name || '-'}</td>
                  <td className="py-2">{formatTime(a.clock_in)}</td>
                  <td className="py-2">{formatTime(a.clock_out)}</td>
                  <td className="py-2 space-x-2">
                    {a.clock_in_lat && (
                      <a
                        href={`https://maps.google.com/?q=${a.clock_in_lat},${a.clock_in_lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 underline"
                      >
                        Masuk
                      </a>
                    )}
                    {a.clock_out_lat && (
                      <a
                        href={`https://maps.google.com/?q=${a.clock_out_lat},${a.clock_out_lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-600 underline"
                      >
                        Pulang
                      </a>
                    )}
                  </td>
                </tr>
              ))}
              {attendances.length === 0 && (
                <tr>
                  <td colSpan="5" className="py-3 text-center text-slate-400">Belum ada data absensi.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daftar Pengajuan Izin Sakit & Surat */}
      <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">Pengajuan Izin Sakit</h2>
        <div className="space-y-2 text-sm">
          {leaves.map((l) => {
            const st = STATUS_LABEL[l.status] || { text: l.status, cls: 'bg-slate-200 text-slate-700' }
            return (
              <div key={l.id} className="flex flex-wrap justify-between items-center gap-3 p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-800">
                    {l.profiles?.full_name || '-'} — {formatDateIndo(l.leave_date)}
                  </p>
                  <p className="text-slate-600">{l.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenFile(l.file_path)}
                    className="text-blue-600 underline text-xs mr-2"
                  >
                    Lihat Surat
                  </button>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${st.cls}`}>
                    {st.text}
                  </span>
                  {l.status === 'pending' && (
                    <>
                      <button
                        onClick={() => handleUpdateLeaveStatus(l.id, 'approved')}
                        className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs hover:bg-emerald-700"
                      >
                        Setujui
                      </button>
                      <button
                        onClick={() => handleUpdateLeaveStatus(l.id, 'rejected')}
                        className="bg-red-600 text-white px-2.5 py-1 rounded text-xs hover:bg-red-700"
                      >
                        Tolak
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
          {leaves.length === 0 && <p className="text-slate-400">Belum ada pengajuan izin sakit.</p>}
        </div>
      </div>
    </div>
  )
}