import { useEffect, useState } from 'react'

// Status awal: true jika browser melaporkan perangkat terhubung ke jaringan.
function getInitialStatus() {
  if (typeof navigator === 'undefined') return true

  return navigator.onLine
}

/**
 * Mengembalikan true jika perangkat terhubung ke jaringan, false jika terputus.
 * Berubah otomatis saat browser memicu event "online" / "offline".
 *
 * Catatan: browser hanya tahu perangkat terhubung ke jaringan (Wi-Fi, kabel,
 * data seluler). Wi-Fi yang tersambung tetapi tidak punya akses internet
 * tidak selalu terdeteksi.
 */
function useOnlineStatus() {
  const [online, setOnline] = useState(getInitialStatus)

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Sinkronkan lagi jika status berubah sebelum listener terpasang
    setOnline(navigator.onLine)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return online
}

export default useOnlineStatus