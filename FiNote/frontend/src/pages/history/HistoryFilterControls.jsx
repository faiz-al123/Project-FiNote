import { useCallback, useEffect, useRef, useState } from 'react'

import IconGrid from '../../assets1/historyassets/dashboard.png'
import { formatTanggal } from '../../utils/format'

/* ========================================
   Kontrol filter halaman Riwayat:
   - DateRangePicker : rentang tanggal dengan satu kalender
   - CategorySelect  : dropdown kategori (pil dari aset desain)
   Gaya ada di HistoryPage.css (class "history-...").
======================================== */

/* ---------- Ikon kecil (SVG) ---------- */

function Svg({ size = 22, children, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const IconCalendar = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M8 3v4M16 3v4M3 10h18" />
    <path
      d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"
      strokeWidth="2.4"
    />
  </Svg>
)

export const IconChevronDown = (p) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
)

export const IconChevronLeft = (p) => (
  <Svg {...p}>
    <path d="m15 6-6 6 6 6" />
  </Svg>
)

export const IconChevronRight = (p) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
)

/* ---------- Helper tanggal (tanpa zona waktu) ---------- */

const pad = (n) => String(n).padStart(2, '0')

// (2026, 10, 5) -> "2026-11-05"  (bulan berbasis 0, seperti Date)
const toIso = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`

function todayIso() {
  const d = new Date()
  return toIso(d.getFullYear(), d.getMonth(), d.getDate())
}

// Bulan yang ditampilkan pertama kali: bulan tanggal awal, atau bulan ini.
function initialView(startIso) {
  const base = startIso ? startIso.split('-').map(Number) : null
  const now = new Date()

  return base
    ? { year: base[0], month: base[1] - 1 }
    : { year: now.getFullYear(), month: now.getMonth() }
}

// Hari dimulai dari Senin.
const WEEKDAYS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN']

function monthLabel({ year, month }) {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month, 1))
}

// Daftar sel kalender: null = kotak kosong sebelum tanggal 1.
function buildCells({ year, month }) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const total = new Date(year, month + 1, 0).getDate()

  return [
    ...Array(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ]
}

/* ---------- Tutup popover saat klik di luar / tekan Escape ---------- */

function useDismiss(open, rootRef, onDismiss) {
  useEffect(() => {
    if (!open) return undefined

    function handleDown(event) {
      if (!rootRef.current?.contains(event.target)) onDismiss()
    }

    function handleKey(event) {
      if (event.key === 'Escape') onDismiss()
    }

    document.addEventListener('mousedown', handleDown)
    document.addEventListener('keydown', handleKey)

    return () => {
      document.removeEventListener('mousedown', handleDown)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, rootRef, onDismiss])
}

/* ========================================
   DateRangePicker
   Props:
   - start, end : "YYYY-MM-DD" atau "" (kosong)
   - onChange(start, end)
   Klik tanggal pertama = awal, klik tanggal kedua = akhir.
   Jika ditutup saat baru satu tanggal dipilih, filter berlaku
   untuk tanggal itu saja (awal = akhir).
======================================== */

export function DateRangePicker({ start, end, onChange }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => initialView(start))
  const rootRef = useRef(null)

  const close = useCallback(() => {
    setOpen(false)
    if (start && !end) onChange(start, start)
  }, [start, end, onChange])

  useDismiss(open, rootRef, close)

  function toggle() {
    if (open) {
      close()
      return
    }

    setView(initialView(start))
    setOpen(true)
  }

  function moveMonth(step) {
    setView(({ year, month }) => {
      const next = new Date(year, month + step, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  function pickDay(iso) {
    if (!start || end) {
      // mulai pilihan baru
      onChange(iso, '')
      return
    }

    // tanggal kedua; kalau lebih awal dari tanggal awal, ditukar
    const [from, to] = iso < start ? [iso, start] : [start, iso]
    onChange(from, to)
    setOpen(false)
  }

  const today = todayIso()
  const hasValue = Boolean(start || end)

  return (
    <div className="history-picker" ref={rootRef}>
      <button
        type="button"
        className={`history-field history-date-field ${open ? 'is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <IconCalendar size={22} className="history-field-icon" />

        <span className={`history-field-text ${hasValue ? '' : 'is-placeholder'}`}>
          {start ? formatTanggal(start) : 'dd/mm/yyyy'}
          <span className="history-date-dash">–</span>
          {end ? formatTanggal(end) : 'dd/mm/yyyy'}
        </span>

        <IconChevronDown
          size={20}
          className={`history-field-chevron ${open ? 'is-flipped' : ''}`}
        />
      </button>

      {open && (
        <div
          className="history-popover history-calendar"
          role="dialog"
          aria-label="Pilih rentang tanggal"
        >
          <div className="history-calendar-head">
            <strong>{monthLabel(view)}</strong>

            <div className="history-calendar-nav">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => moveMonth(-1)}
              >
                <IconChevronLeft size={22} />
              </button>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => moveMonth(1)}
              >
                <IconChevronRight size={22} />
              </button>
            </div>
          </div>

          <div className="history-calendar-grid">
            {WEEKDAYS.map((name) => (
              <span className="history-calendar-weekday" key={name}>
                {name}
              </span>
            ))}

            {buildCells(view).map((day, index) => {
              if (day === null) {
                return <span key={`blank-${index}`} />
              }

              const iso = toIso(view.year, view.month, day)
              const isStart = iso === start
              const isEnd = iso === end
              const inRange = start && end && iso > start && iso < end

              const classes = [
                'history-calendar-day',
                isStart && 'is-start',
                isEnd && 'is-end',
                inRange && 'is-in-range',
                iso === today && 'is-today',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <button
                  type="button"
                  key={iso}
                  className={classes}
                  aria-label={formatTanggal(iso)}
                  aria-pressed={isStart || isEnd}
                  onClick={() => pickDay(iso)}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

/* ========================================
   CategorySelect
   Props:
   - categories : [{ id, name }]
   - value      : id kategori terpilih, "" = semua
   - onChange(id)
   - pillFor(name) : gambar pil kategori (dari aset desain)
======================================== */

export function CategorySelect({ categories, value, onChange, pillFor }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, rootRef, close)

  const selected = categories.find((item) => String(item.id) === String(value))

  function choose(id) {
    onChange(id)
    setOpen(false)
  }

  return (
    <div className="history-picker" ref={rootRef}>
      <button
        type="button"
        className={`history-field history-category-field ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img
          className="history-field-icon history-field-icon-img"
          src={IconGrid}
          alt=""
        />

        <span className={`history-field-text ${selected ? '' : 'is-plain'}`}>
          {selected ? selected.name : 'Semua Kategori'}
        </span>

        <IconChevronDown
          size={20}
          className={`history-field-chevron ${open ? 'is-flipped' : ''}`}
        />
      </button>

      {open && (
        <ul
          className="history-popover history-category-list"
          role="listbox"
          aria-label="Pilih kategori"
        >
          <li role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={!selected}
              className={`history-category-option is-all ${selected ? '' : 'is-selected'}`}
              onClick={() => choose('')}
            >
              Semua Kategori
            </button>
          </li>

          {categories.map((item) => {
            const pill = pillFor(item.name)
            const isSelected = selected?.id === item.id

            return (
              <li role="presentation" key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  aria-label={item.name}
                  className={`history-category-option ${
                    isSelected ? 'is-selected' : ''
                  }`}
                  onClick={() => choose(String(item.id))}
                >
                  {pill ? <img src={pill} alt="" /> : item.name}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
