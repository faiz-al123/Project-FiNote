import { useEffect, useMemo, useState } from 'react'

// Aset halaman Riwayat (src/assets1/historyassets)
import BreadcrumbImg from '../../assets1/historyassets/breadcrumb.png'
import TitleRowImg from '../../assets1/historyassets/title_row .png'
import IlustrasiKalender from '../../assets1/historyassets/ilustrasi_kalender.png'
import CardHeaderImg from '../../assets1/historyassets/card_header.png'
import TileJumlah from '../../assets1/historyassets/jumlah_transaksi.png'
import TileRataRata from '../../assets1/historyassets/pengeluaran_hari_ini.png'
import IconReset from '../../assets1/historyassets/icon.png'
import IconFilter from '../../assets1/historyassets/vector.png'

import PillMakanan from '../../assets1/historyassets/makanan.png'
import PillTransportasi from '../../assets1/historyassets/transportasi.png'
import PillBelanja from '../../assets1/historyassets/belanja.png'
import PillTagihan from '../../assets1/historyassets/tagihan.png'
import PillHiburan from '../../assets1/historyassets/hiburan.png'
import PillLainnya from '../../assets1/historyassets/lainnya.png'

import {
  getAllTransactionHistory,
  getTransactionCategories,
} from '../../api/transaction.api'
import { formatRupiah, formatTanggal } from '../../utils/format'

import AppLayout from '../../components/layout/AppLayout'
import HistoryTableSkeleton from './HistoryTableSkeleton'
import {
  CategorySelect,
  DateRangePicker,
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
} from './HistoryFilterControls'
import './HistoryPage.css'

const ROWS_PER_PAGE = 10

// Pil kategori (ikon + nama sudah ada di gambar), dicari lewat nama kategori.
const PILLS = {
  makanan: PillMakanan,
  transportasi: PillTransportasi,
  belanja: PillBelanja,
  tagihan: PillTagihan,
  hiburan: PillHiburan,
  lainnya: PillLainnya,
}

function pillFor(name) {
  return PILLS[String(name || '').trim().toLowerCase()] || null
}

function getCategoriesFromResponse(result) {
  const candidates = [
    result?.data?.categories,
    result?.data?.kategori,
    result?.data?.kategoris,
    result?.categories,
    result?.kategori,
    result?.data,
  ]

  return candidates.find(Array.isArray) || []
}

function getCategoryId(category) {
  return category.kategori_id ?? category.category_id ?? category.id
}

function getCategoryName(category) {
  return (
    category.nama_kategori ??
    category.nama ??
    category.name ??
    category.namaKategori ??
    ''
  )
}

function parseNominal(value) {
  if (value === '' || value == null) return null

  const cleaned = String(value).replace(/[^\d]/g, '')

  if (!cleaned) return null

  return Number(cleaned)
}

function formatNominalInput(value) {
  const number = parseNominal(value)

  if (number === null) return ''

  return new Intl.NumberFormat('id-ID').format(number)
}

// Nomor halaman: halaman pertama, terakhir, dan sekitar halaman aktif
function getPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }

  const pages = new Set([1, total, current - 1, current, current + 1])
  const sorted = [...pages]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b)

  const result = []
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push(`gap-${page}`)
    }
    result.push(page)
  })

  return result
}

function HistoryPage({ user, onLogout, onNavigate }) {
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const [categoryFilter, setCategoryFilter] = useState('')
  const [minimumAmount, setMinimumAmount] = useState('')
  const [maximumAmount, setMaximumAmount] = useState('')

  const [appliedFilters, setAppliedFilters] = useState(null)

  const [currentPage, setCurrentPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterError, setFilterError] = useState('')

  // Memuat kategori dan seluruh riwayat transaksi.
  useEffect(() => {
    let cancelled = false

    async function loadInitialData() {
      setLoading(true)
      setError('')

      try {
        // Skeleton tampil minimal 500 ms agar tidak berkedip
        const minimumLoading = new Promise((r) => setTimeout(r, 500))

        const [categoryResult, historyResult] = await Promise.all([
          getTransactionCategories(),
          getAllTransactionHistory(),
          minimumLoading,
        ])

        if (cancelled) return

        const categoryRows = getCategoriesFromResponse(categoryResult)

        setCategories(
          categoryRows
            .map((item) => ({
              id: getCategoryId(item),
              name: getCategoryName(item),
            }))
            .filter((item) => item.id != null && item.name),
        )

        setTransactions(historyResult)
      } catch (err) {
        if (cancelled) return

        if (err.status === 401) {
          onLogout?.()
          return
        }

        setError(
          err.message ||
            'Riwayat transaksi gagal dimuat. Silakan coba kembali.',
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadInitialData()

    return () => {
      cancelled = true
    }
  }, [onLogout])

  // Memeriksa dan menerapkan filter.
  function handleFilter(event) {
    event.preventDefault()

    const minimum = parseNominal(minimumAmount)
    const maximum = parseNominal(maximumAmount)

    if (minimum !== null && maximum !== null && minimum > maximum) {
      setFilterError(
        'Nominal minimum tidak boleh lebih besar dari nominal maksimum.',
      )
      return
    }

    if (startDate && endDate && startDate > endDate) {
      setFilterError('Tanggal awal tidak boleh lebih besar dari tanggal akhir.')
      return
    }

    setFilterError('')

    setAppliedFilters({
      startDate,
      endDate,
      category: categoryFilter,
      minimum,
      maximum,
    })

    setCurrentPage(1)
  }

  // Mengembalikan filter ke kondisi awal.
  function handleResetFilter() {
    setStartDate('')
    setEndDate('')
    setCategoryFilter('')
    setMinimumAmount('')
    setMaximumAmount('')
    setAppliedFilters(null)
    setFilterError('')
    setCurrentPage(1)
  }

  // Data yang sudah difilter
  const filteredTransactions = useMemo(() => {
    if (!appliedFilters) return transactions

    return transactions.filter((item) => {
      const date = String(item.tanggal || '').slice(0, 10)
      const amount = Number(item.jumlah) || 0
      const categoryId = String(item.kategori_id ?? item.category_id ?? '')

      if (appliedFilters.startDate && date < appliedFilters.startDate) return false
      if (appliedFilters.endDate && date > appliedFilters.endDate) return false
      if (appliedFilters.category && categoryId !== String(appliedFilters.category)) return false
      if (appliedFilters.minimum !== null && amount < appliedFilters.minimum) return false
      if (appliedFilters.maximum !== null && amount > appliedFilters.maximum) return false

      return true
    })
  }, [transactions, appliedFilters])

  // Ringkasan dihitung dari seluruh data hasil filter (bukan hanya halaman ini)
  const totalPengeluaran = useMemo(
    () =>
      filteredTransactions.reduce(
        (sum, item) => sum + (Number(item.jumlah) || 0),
        0,
      ),
    [filteredTransactions],
  )

  const jumlahTransaksi = filteredTransactions.length

  const rataRata =
    jumlahTransaksi > 0 ? Math.round(totalPengeluaran / jumlahTransaksi) : 0

  // Pagination dihitung dari data yang sudah difilter
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / ROWS_PER_PAGE),
  )

  const firstIndex = (currentPage - 1) * ROWS_PER_PAGE

  const visibleTransactions = useMemo(
    () => filteredTransactions.slice(firstIndex, firstIndex + ROWS_PER_PAGE),
    [filteredTransactions, firstIndex],
  )

  function changePage(page) {
    if (page < 1 || page > totalPages) return
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Nilai kartu ringkasan: skeleton saat memuat, "-" jika gagal
  function statValue(text) {
    if (loading) return <span className="skeleton history-stat-skeleton" />
    return error ? '-' : text
  }

  const showFooter = !loading && filteredTransactions.length > 0

  return (
    <AppLayout
      activePage="riwayat"
      user={user}
      onNavigate={onNavigate}
      onLogout={onLogout}
      className="history-layout"
    >
      <div className="app-workspace history-workspace">
        <main className="history-main">
          {/* HEADER: breadcrumb, judul, ilustrasi (gambar dari desain) */}
          <header className="history-header">
            <div className="history-breadcrumb">
              <img src={BreadcrumbImg} alt="" />
              {/* Area klik di atas ikon rumah + teks "Dashboard" */}
              <button
                type="button"
                className="history-breadcrumb-link"
                aria-label="Kembali ke Dashboard"
                onClick={() => onNavigate?.('dashboard')}
              />
            </div>

            <h1 className="history-sr-only">Riwayat Transaksi</h1>
            <p className="history-sr-only">
              Lihat semua catatan pengeluaranmu di sini
            </p>
            <img className="history-title-img" src={TitleRowImg} alt="" />

            <img className="history-illustration" src={IlustrasiKalender} alt="" />
          </header>

          {/* FILTER */}
          <form className="history-filter-panel" onSubmit={handleFilter}>
            <div className="history-filter-group history-filter-group-date">
              <span className="history-filter-label">Rentang Tanggal</span>
              <DateRangePicker
                start={startDate}
                end={endDate}
                onChange={(from, to) => {
                  setStartDate(from)
                  setEndDate(to)
                  setFilterError('')
                }}
              />
            </div>

            <span className="history-filter-divider" aria-hidden="true" />

            <div className="history-filter-group history-filter-group-category">
              <span className="history-filter-label">Pilih Kategori</span>
              <CategorySelect
                categories={categories}
                value={categoryFilter}
                pillFor={pillFor}
                onChange={(id) => {
                  setCategoryFilter(id)
                  setFilterError('')
                }}
              />
            </div>

            <span className="history-filter-divider" aria-hidden="true" />

            <div className="history-filter-group history-filter-group-nominal">
              <span className="history-filter-label">Rentang Nominal</span>

              <div className="history-nominal">
                <label className="history-nominal-field">
                  <span className="history-nominal-prefix">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    aria-label="Nominal minimum"
                    value={minimumAmount}
                    onChange={(event) => {
                      setMinimumAmount(formatNominalInput(event.target.value))
                      setFilterError('')
                    }}
                  />
                </label>

                <span className="history-nominal-sep">–</span>

                <label className="history-nominal-field">
                  <span className="history-nominal-prefix">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="100.000"
                    aria-label="Nominal maksimum"
                    value={maximumAmount}
                    onChange={(event) => {
                      setMaximumAmount(formatNominalInput(event.target.value))
                      setFilterError('')
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="history-filter-actions">
              <button
                type="submit"
                className="history-button history-button-primary"
                disabled={loading}
              >
                <img src={IconFilter} alt="" />
                Filter
              </button>

              <button
                type="button"
                className="history-button history-button-outline"
                onClick={handleResetFilter}
                disabled={loading}
              >
                <img src={IconReset} alt="" />
                Reset
              </button>
            </div>
          </form>

          {/* PESAN ERROR */}
          {filterError && (
            <div className="history-error" role="alert">
              {filterError}
            </div>
          )}

          {error && (
            <div className="history-error" role="alert">
              {error}
            </div>
          )}

          {/* RINGKASAN: total, jumlah, rata-rata (dari data hasil filter) */}
          <section className="history-stats" aria-label="Ringkasan riwayat">
            <article className="history-stat">
              <span className="history-stat-tile history-stat-tile-calendar">
                <IconCalendar size={30} />
              </span>
              <div>
                <h2>Total Pengeluaran</h2>
                <p>{statValue(formatRupiah(totalPengeluaran))}</p>
              </div>
            </article>

            <article className="history-stat">
              <img src={TileJumlah} alt="" />
              <div>
                <h2>Jumlah Transaksi</h2>
                <p>{statValue(`${jumlahTransaksi} Transaksi`)}</p>
              </div>
            </article>

            <article className="history-stat">
              <img src={TileRataRata} alt="" />
              <div>
                <h2>Rata-rata Pengeluaran</h2>
                <p>{statValue(formatRupiah(rataRata))}</p>
              </div>
            </article>
          </section>

          {/* TABEL RIWAYAT */}
          <section className="history-card">
            <h2 className="history-card-title">
              <img src={CardHeaderImg} alt="Daftar Transaksi" />
            </h2>

            <div className="history-table-scroll">
              <table className="history-table">
                <thead>
                  <tr>
                    <th className="col-date">Tanggal</th>
                    <th className="col-desc">Deskripsi</th>
                    <th className="col-category">Kategori</th>
                    <th className="col-amount">Nominal</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <HistoryTableSkeleton />
                  ) : visibleTransactions.length > 0 ? (
                    visibleTransactions.map((item, index) => {
                      const pill = pillFor(item.nama_kategori)

                      return (
                        <tr key={item.transaksi_id || index}>
                          <td>{formatTanggal(item.tanggal)}</td>
                          <td>{item.catatan || '-'}</td>
                          <td>
                            {pill ? (
                              <img
                                className="history-pill"
                                src={pill}
                                alt={item.nama_kategori}
                              />
                            ) : (
                              item.nama_kategori || '-'
                            )}
                          </td>
                          <td className="history-amount">
                            {formatRupiah(item.jumlah)}
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr className="history-empty-row">
                      <td colSpan="4">
                        <div className="history-empty">
                          <img src={TileJumlah} alt="" />
                          <p>
                            {appliedFilters
                              ? '"Data Tidak Ditemukan"'
                              : 'Belum ada Catatan Riwayat Pengeluaran, silahkan klik "Transaksi" .'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {showFooter && (
              <div className="history-footer">
                <p className="history-count">
                  Menampilkan {firstIndex + 1}–
                  {firstIndex + visibleTransactions.length} dari{' '}
                  {filteredTransactions.length} data
                </p>

                <nav
                  className="history-pagination"
                  aria-label="Pagination riwayat transaksi"
                >
                  <button
                    type="button"
                    className="history-page-button"
                    onClick={() => changePage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Halaman sebelumnya"
                  >
                    <IconChevronLeft size={20} />
                  </button>

                  {getPageNumbers(currentPage, totalPages).map((page) =>
                    typeof page === 'string' ? (
                      <span key={page} className="history-page-ellipsis">
                        …
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        className={`history-page-button ${
                          currentPage === page ? 'active' : ''
                        }`}
                        onClick={() => changePage(page)}
                        aria-current={currentPage === page ? 'page' : undefined}
                      >
                        {page}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    className="history-page-button"
                    onClick={() => changePage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Halaman berikutnya"
                  >
                    <IconChevronRight size={20} />
                  </button>
                </nav>
              </div>
            )}
          </section>
        </main>
      </div>
    </AppLayout>
  )
}

export default HistoryPage