import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';
import { RefreshCw, Check, ShieldAlert, Calendar, Play } from 'lucide-react';

const CODE_CYCLE = ['P', 'S', 'X', 'HR', ''];

const CODE_STYLES = {
  P: { bg: '#548235', color: '#ffffff', label: 'Pagi' },
  S: { bg: '#ffff00', color: '#1f2937', label: 'Siang' },
  X: { bg: '#ff0000', color: '#ffffff', label: 'Libur' },
  HR: { bg: '#4b5563', color: '#ffffff', label: 'Hari Raya' },
};

const EMP_BADGE = {
  tetap: { label: 'Tetap', bg: 'rgba(15,118,110,0.12)', color: '#0f766e' },
  outsourcing: { label: 'Outsourcing', bg: 'rgba(37,99,235,0.12)', color: '#1d4ed8' },
  harian: { label: 'Harian', bg: 'rgba(234,179,8,0.18)', color: '#a16207' },
};

export default function ObRosterPanel() {
  const [month, setMonth] = useState('2026-12');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingCell, setSavingCell] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const fetchRoster = useCallback(async (targetMonth = month) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/cs-rosters?month=${targetMonth}`, { forceRefresh: true });
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat roster bulanan OB.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchRoster(month);
  }, [month, fetchRoster]);

  useEffect(() => {
    if (!successMsg) return;
    const t = setTimeout(() => setSuccessMsg(null), 4500);
    return () => clearTimeout(t);
  }, [successMsg]);

  const handleCycleCell = async (row, dayObj) => {
    const current = row.cells?.[dayObj.day]?.shift_code || '';
    const idx = CODE_CYCLE.indexOf(current);
    const nextCode = CODE_CYCLE[(idx + 1) % CODE_CYCLE.length];
    const key = `${row.user_id}:${dayObj.day}`;

    setSavingCell(key);
    setError(null);

    try {
      const res = await api.put('/cs-rosters/cell', {
        cs_user_id: row.user_id,
        tanggal: dayObj.date,
        shift_code: nextCode || null,
        building_id: row.building?.id || null,
      });

      if (res.success) {
        await fetchRoster(month);
      }
    } catch (err) {
      setError(err.message || 'Gagal menyimpan perubahan jadwal.');
    } finally {
      setSavingCell(null);
    }
  };

  const handleGenerateTasksToday = async () => {
    setGenerating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const todayStr = new Date().toLocaleDateString('en-CA');
      const res = await api.post('/tasks/generate', { date: todayStr });
      if (res.success) {
        const g = res.data?.generated ?? 0;
        const s = res.data?.skipped ?? 0;
        setSuccessMsg(`Generate tugas hari ini (${todayStr}) selesai: ${g} dibuat, ${s} sudah ada.`);
      }
    } catch (err) {
      setError(err.message || 'Gagal men-generate tugas harian.');
    } finally {
      setGenerating(false);
    }
  };

  const days = data?.days || [];
  const rows = data?.rows || [];
  const totals = data?.daily_totals || {};

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} /> Roster Jadwal Bulanan OB
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Klik sel tanggal untuk mengganti status shift secara berurutan: <strong>P</strong> → <strong>S</strong> → <strong>X</strong> → <strong>HR</strong> → Kosong
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="month"
            className="form-control"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            style={{ width: '165px', height: '38px' }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fetchRoster(month)}
            disabled={loading}
          >
            <RefreshCw size={15} /> Muat Ulang
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerateTasksToday}
            disabled={generating}
            style={{ fontWeight: 700 }}
          >
            <Play size={15} /> {generating ? 'Memproses...' : 'Generate Tugas Hari Ini'}
          </button>
        </div>
      </div>

      {/* Legenda Jam Shift Weekday vs Weekend */}
      <div className="glass-panel" style={{ padding: '12px 16px', marginBottom: '16px', display: 'flex', gap: '18px', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.82rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '18px', height: '18px', borderRadius: '4px', background: '#548235', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.72rem' }}>P</span>
          <strong>Pagi:</strong> Sen–Jum 06:00–14:00 | Sab–Min 06:00–11:30
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '18px', height: '18px', borderRadius: '4px', background: '#ffff00', color: '#1f2937', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.72rem', border: '1px solid #d1d5db' }}>S</span>
          <strong>Siang:</strong> Sen–Jum 14:00–22:00 | Sab–Min 14:00–19:30
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '18px', height: '18px', borderRadius: '4px', background: '#ff0000', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.72rem' }}>X</span>
          <strong>Libur</strong>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '24px', height: '18px', borderRadius: '4px', background: '#4b5563', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.68rem' }}>HR</span>
          <strong>Hari Raya</strong>
        </span>
      </div>

      {successMsg && (
        <div className="alert alert-success" style={{ marginBottom: '14px' }}>
          <Check size={16} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
          <ShieldAlert size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <div className="spinner"></div>
        </div>
      ) : (
        <div className="table-container" style={{ overflowX: 'auto' }}>
          <table className="data-table" style={{ fontSize: '0.78rem', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ position: 'sticky', left: 0, zIndex: 2, background: '#f8fafc', minWidth: '72px' }}>NIP</th>
                <th style={{ position: 'sticky', left: '72px', zIndex: 2, background: '#f8fafc', minWidth: '175px' }}>Nama Petugas</th>
                <th style={{ minWidth: '125px' }}>Area Default</th>
                {days.map(d => (
                  <th
                    key={d.day}
                    style={{
                      textAlign: 'center',
                      padding: '6px 4px',
                      minWidth: '34px',
                      background: d.is_weekend ? '#fee2e2' : '#eff6ff',
                      color: d.is_weekend ? '#b91c1c' : '#1e3a8a',
                    }}
                  >
                    <div style={{ fontSize: '0.64rem', fontWeight: 700 }}>{d.day_name}</div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>{d.day}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const badge = EMP_BADGE[row.employment_type] || EMP_BADGE.tetap;
                return (
                  <tr key={row.user_id} style={{ opacity: row.is_active ? 1 : 0.55 }}>
                    <td style={{ position: 'sticky', left: 0, zIndex: 1, background: '#ffffff', fontWeight: 600 }}>
                      <code>{row.nip || '-'}</code>
                    </td>
                    <td style={{ position: 'sticky', left: '72px', zIndex: 1, background: '#ffffff' }}>
                      <div style={{ fontWeight: 700 }}>{row.full_name}</div>
                      <span style={{ display: 'inline-block', marginTop: '2px', padding: '1px 6px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 700, background: badge.bg, color: badge.color }}>
                        {badge.label}{!row.is_active ? ' • Non-aktif' : ''}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {row.building ? `${row.building.kode_gedung}` : 'Fleksibel'}
                    </td>
                    {days.map(d => {
                      const cell = row.cells?.[d.day];
                      const code = cell?.shift_code || '';
                      const styleCfg = CODE_STYLES[code];
                      const isSaving = savingCell === `${row.user_id}:${d.day}`;
                      return (
                        <td
                          key={d.day}
                          onClick={() => !isSaving && handleCycleCell(row, d)}
                          title={`${row.full_name} • ${d.date}: ${styleCfg ? styleCfg.label : 'Kosong'}${cell?.catatan ? ` (${cell.catatan})` : ''} — klik untuk ubah`}
                          style={{
                            textAlign: 'center',
                            padding: '4px 2px',
                            cursor: isSaving ? 'wait' : 'pointer',
                            background: styleCfg ? styleCfg.bg : (d.is_weekend ? '#fef2f2' : '#ffffff'),
                            color: styleCfg ? styleCfg.color : '#9ca3af',
                            fontWeight: 800,
                            userSelect: 'none',
                            border: '1px solid #e5e7eb',
                          }}
                        >
                          {isSaving ? '…' : (code || '-')}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {/* Ringkasan Harian: Pagi, Siang, Libur, Total Masuk */}
              <tr style={{ background: '#f0fdf4', fontWeight: 700 }}>
                <td colSpan="3" style={{ position: 'sticky', left: 0, background: '#f0fdf4' }}>Total Shift 1 (P)</td>
                {days.map(d => (
                  <td key={d.day} style={{ textAlign: 'center', color: '#166534' }}>{totals[d.day]?.P ?? 0}</td>
                ))}
              </tr>
              <tr style={{ background: '#fefce8', fontWeight: 700 }}>
                <td colSpan="3" style={{ position: 'sticky', left: 0, background: '#fefce8' }}>Total Shift 2 (S)</td>
                {days.map(d => (
                  <td key={d.day} style={{ textAlign: 'center', color: '#854d0e' }}>{totals[d.day]?.S ?? 0}</td>
                ))}
              </tr>
              <tr style={{ background: '#fef2f2', fontWeight: 700 }}>
                <td colSpan="3" style={{ position: 'sticky', left: 0, background: '#fef2f2' }}>Total Libur (X / HR)</td>
                {days.map(d => (
                  <td key={d.day} style={{ textAlign: 'center', color: '#991b1b' }}>
                    {(totals[d.day]?.X ?? 0) + (totals[d.day]?.HR ?? 0)}
                  </td>
                ))}
              </tr>
              <tr style={{ background: '#eff6ff', fontWeight: 800 }}>
                <td colSpan="3" style={{ position: 'sticky', left: 0, background: '#eff6ff' }}>Total OB Masuk</td>
                {days.map(d => (
                  <td key={d.day} style={{ textAlign: 'center', color: '#1e3a8a' }}>{totals[d.day]?.working ?? 0}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
