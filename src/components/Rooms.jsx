import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { Plus, Edit2, Trash2, Check, X, ShieldAlert, QrCode, Download, Eye, Printer, Layers, Search } from 'lucide-react';
import { useConfirm } from '../context/ConfirmContext.jsx';
import BulkQrPrint from './BulkQrPrint.jsx';

export default function Rooms() {
  const confirm = useConfirm();
  const [rooms, setRooms] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [templates, setTemplates] = useState([]); // Checklist Templates
  const [areas, setAreas] = useState([]); // Master Area Ruangan (dari API /room-areas)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Bulk QR Print View State
  const [showBulkPrint, setShowBulkPrint] = useState(false);

  // Form State
  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [floor, setFloor] = useState(1);
  const [buildingId, setBuildingId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [checklistTemplateId, setChecklistTemplateId] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeter, setRadiusMeter] = useState('');
  const [fetchingGps, setFetchingGps] = useState(false);

  // QR Code Preview State
  const [previewingRoom, setPreviewingRoom] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);

  // Filter State
  const [selectedBuildingFilter, setSelectedBuildingFilter] = useState('');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal Master Area Ruangan State
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [areaNomor, setAreaNomor] = useState('');
  const [areaNama, setAreaNama] = useState('');
  const [areaUrutan, setAreaUrutan] = useState('');
  const [areaIsActive, setAreaIsActive] = useState(true);
  const [areaSaving, setAreaSaving] = useState(false);
  const [areaError, setAreaError] = useState(null);
  const [areaSuccess, setAreaSuccess] = useState(null);

  // Checklist Tambahan Khusus Ruangan (inline di modal Edit Ruangan)
  const [roomTemplateItems, setRoomTemplateItems] = useState([]);
  const [roomCustomItems, setRoomCustomItems] = useState([]);
  const [loadingRoomChecklists, setLoadingRoomChecklists] = useState(false);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemFreq, setCustomItemFreq] = useState('harian');
  const [customItemDayOfWeek, setCustomItemDayOfWeek] = useState(1);
  const [customItemDayOfMonth, setCustomItemDayOfMonth] = useState(1);
  const [savingCustomItem, setSavingCustomItem] = useState(false);
  const [customChecklistError, setCustomChecklistError] = useState(null);

  // Logika Filter Ruangan berdasarkan Gedung + Area + Pencarian
  const filteredRooms = rooms.filter(r => {
    const matchBuilding = selectedBuildingFilter === '' ||
      r.building_id === selectedBuildingFilter ||
      (r.building && r.building.id === selectedBuildingFilter);

    const roomAreaId = r.room_area_id || r.area?.id || null;
    const matchArea = selectedAreaFilter === '' ||
      (selectedAreaFilter === '__no_area__' && !roomAreaId) ||
      roomAreaId === selectedAreaFilter;

    const keyword = searchTerm.trim().toLowerCase();
    const matchSearch = keyword === '' ||
      (r.name || r.nama_ruangan || '').toLowerCase().includes(keyword) ||
      (r.code || r.kode_ruangan || '').toLowerCase().includes(keyword) ||
      (r.area?.nama_area || r.area_name || '').toLowerCase().includes(keyword);

    return matchBuilding && matchArea && matchSearch;
  });

  const hasActiveFilter = selectedBuildingFilter !== '' ||
    selectedAreaFilter !== '' || searchTerm.trim() !== '';

  const handleResetFilters = () => {
    setSelectedBuildingFilter('');
    setSelectedAreaFilter('');
    setSearchTerm('');
  };

  // Jumlah ruangan per area (untuk judul grup di tabel)
  const areaCounts = filteredRooms.reduce((acc, r) => {
    const key = r.room_area_id || r.area?.id || '__none__';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  // Refetch hanya data ruangan tanpa memuat ulang master lookup
  const fetchRooms = async () => {
    try {
      const res = await api.get('/rooms?per_page=1000', { forceRefresh: true });
      if (res.success) {
        setRooms(res.data.data || res.data || []);
      }
    } catch (err) {
      console.error('Failed to refresh rooms list:', err);
    }
  };

  // Refetch daftar master area ruangan (forceRefresh agar langsung sinkron setelah mutasi)
  const fetchAreas = async () => {
    try {
      const res = await api.get('/room-areas', { forceRefresh: true });
      if (res.success) {
        setAreas(res.data.data || res.data || []);
      }
    } catch (err) {
      console.error('Failed to refresh room areas:', err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [roomsRes, buildingsRes, templatesRes, areasRes] = await Promise.all([
        api.get('/rooms?per_page=1000'),
        api.get('/buildings?is_active=true&per_page=1000', { lookup: true }),
        api.get('/checklist-templates?per_page=100', { lookup: true }),
        api.get('/room-areas', { lookup: true }).catch(() => ({ success: false }))
      ]);

      if (roomsRes.success) setRooms(roomsRes.data.data || roomsRes.data || []);
      if (buildingsRes.success) setBuildings(buildingsRes.data.data || buildingsRes.data || []);
      if (templatesRes.success) setTemplates(templatesRes.data.data || templatesRes.data || []);
      if (areasRes.success) setAreas(areasRes.data.data || areasRes.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat data master.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const fetchRoomChecklists = async (targetRoomId) => {
    if (!targetRoomId) {
      setRoomTemplateItems([]);
      setRoomCustomItems([]);
      return;
    }
    setLoadingRoomChecklists(true);
    setCustomChecklistError(null);
    try {
      const res = await api.get(`/rooms/${targetRoomId}/checklists`, { forceRefresh: true });
      if (res.success && res.data) {
        setRoomTemplateItems(res.data.template_items || []);
        setRoomCustomItems(res.data.custom_items || []);
      }
    } catch (err) {
      setCustomChecklistError(err.message || 'Gagal memuat checklist ruangan.');
    } finally {
      setLoadingRoomChecklists(false);
    }
  };

  const handleAddCustomChecklist = async () => {
    if (!editingRoom?.id) return;
    if (!customItemName.trim()) {
      setCustomChecklistError('Nama item checklist tambahan wajib diisi.');
      return;
    }
    setSavingCustomItem(true);
    setCustomChecklistError(null);
    try {
      const payload = {
        nama_item: customItemName.trim(),
        frekuensi: customItemFreq,
      };
      if (customItemFreq === 'mingguan') payload.hari_minggu = Number(customItemDayOfWeek);
      if (customItemFreq === 'bulanan') payload.tanggal_bulan = Number(customItemDayOfMonth);

      const res = await api.post(`/rooms/${editingRoom.id}/custom-checklists`, payload);
      if (res.success) {
        setCustomItemName('');
        setCustomItemFreq('harian');
        await fetchRoomChecklists(editingRoom.id);
      }
    } catch (err) {
      setCustomChecklistError(err.message || 'Gagal menambah checklist tambahan.');
    } finally {
      setSavingCustomItem(false);
    }
  };

  const handleDeleteCustomChecklist = async (item) => {
    if (!editingRoom?.id) return;
    setCustomChecklistError(null);
    try {
      const res = await api.delete(`/rooms/${editingRoom.id}/custom-checklists/${item.checklist_item_id}`);
      if (res.success) {
        await fetchRoomChecklists(editingRoom.id);
      }
    } catch (err) {
      setCustomChecklistError(err.message || 'Gagal menghapus checklist tambahan.');
    }
  };

  const handleOpenNewForm = () => {
    setEditingRoom(null);
    setRoomTemplateItems([]);
    setRoomCustomItems([]);
    setCustomItemName('');
    setCustomItemFreq('harian');
    setCustomChecklistError(null);
    setName('');
    setCode('');
    setFloor(1);
    setBuildingId(buildings[0]?.id || '');
    setAreaId('');
    setChecklistTemplateId('');
    setLatitude('');
    setLongitude('');
    setRadiusMeter('');
    setShowForm(true);
    setPreviewingRoom(null);
  };

  const handleOpenEditForm = (room) => {
    setEditingRoom(room);
    setName(room.name || room.nama_ruangan || '');
    setCode(room.code || room.kode_ruangan || '');
    setFloor(room.floor ?? room.lantai ?? '');
    setBuildingId(room.building_id || room.building?.id || '');
    setAreaId(room.room_area_id || room.area?.id || '');
    setChecklistTemplateId(room.checklist_template_id || room.template?.id || '');
    setLatitude(room.latitude !== null && room.latitude !== undefined ? room.latitude : '');
    setLongitude(room.longitude !== null && room.longitude !== undefined ? room.longitude : '');
    setRadiusMeter(room.radius_meter !== null && room.radius_meter !== undefined ? room.radius_meter : '');
    setCustomItemName('');
    setCustomItemFreq('harian');
    setCustomChecklistError(null);
    setShowForm(true);
    setPreviewingRoom(null);
    fetchRoomChecklists(room.id);
  };

  const handleGetMyCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Browser tidak mendukung deteksi lokasi GPS.');
      return;
    }
    setFetchingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        if (!radiusMeter) setRadiusMeter(30);
        setFetchingGps(false);
      },
      (err) => {
        setFetchingGps(false);
        setError('Gagal mendapatkan lokasi GPS. Pastikan izin lokasi aktif.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const payload = {
      building_id: buildingId,
      room_area_id: areaId || null,
      name,
      code,
      floor: floor !== '' && floor !== null ? parseInt(floor, 10) : null,
      checklist_template_id: checklistTemplateId || null,
      latitude: latitude !== '' ? parseFloat(latitude) : null,
      longitude: longitude !== '' ? parseFloat(longitude) : null,
      radius_meter: radiusMeter !== '' ? parseInt(radiusMeter, 10) : null,
    };

    try {
      let response;
      if (editingRoom) {
        response = await api.put(`/rooms/${editingRoom.id}`, payload);
      } else {
        response = await api.post('/rooms', payload);
      }

      if (response.success) {
        const savedRoom = response.data;
        if (savedRoom && savedRoom.id) {
          if (editingRoom) {
            setRooms(prev => prev.map(r => r.id === editingRoom.id ? { ...r, ...savedRoom } : r));
          } else {
            setRooms(prev => [savedRoom, ...prev]);
          }
        }
        setSuccessMsg(editingRoom ? 'Ruangan berhasil diperbarui.' : 'Ruangan baru berhasil ditambahkan.');
        setShowForm(false);
        setEditingRoom(null);
        // Refresh background ruangan saja tanpa memblokir UI
        fetchRooms();
      }
    } catch (err) {
      if (err.errors) {
        setError(Object.values(err.errors).flat().join(' '));
      } else {
        setError(err.message || 'Terjadi kesalahan saat menyimpan data.');
      }
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({
      title: 'Nonaktifkan / Soft Delete Ruangan',
      message: 'Apakah Anda yakin ingin menonaktifkan ruangan ini? Seluruh data historis tugas, jadwal, bukti laporan, dan audit trail akan tetap tersimpan aman di database.',
      confirmText: 'Ya, Nonaktifkan',
      cancelText: 'Batal',
      type: 'danger'
    }))) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    try {
      const response = await api.delete(`/rooms/${id}`);
      if (response.success) {
        setRooms(prev => prev.filter(r => r.id !== id));
        setSuccessMsg('Ruangan berhasil dinonaktifkan.');
        fetchRooms();
      }
    } catch (err) {
      setError(err.message || 'Gagal menghapus ruangan.');
    }
  };

  const handleViewQrCode = async (room) => {
    setPreviewingRoom(room);
    setLoadingQr(true);
    setQrCodeUrl(null);
    try {
      const blob = await api.get(`/rooms/${room.id}/qr-code/download`);
      const url = URL.createObjectURL(blob);
      setQrCodeUrl(url);
    } catch (err) {
      setError('Gagal memuat QR Code.');
    } finally {
      setLoadingQr(false);
    }
  };

  const handleDownloadQrCode = async (room) => {
    try {
      const blob = await api.get(`/rooms/${room.id}/qr-code/download`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `qrcode-room-${room.code || room.kode_ruangan}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError('Gagal mengunduh QR Code.');
    }
  };

  const resetAreaForm = () => {
    setEditingArea(null);
    setAreaNomor('');
    setAreaNama('');
    setAreaUrutan('');
    setAreaIsActive(true);
  };

  const handleOpenAreaModal = () => {
    resetAreaForm();
    setAreaError(null);
    setAreaSuccess(null);
    setShowAreaModal(true);
    fetchAreas();
  };

  const handleEditArea = (area) => {
    setEditingArea(area);
    setAreaNomor(area.nomor || '');
    setAreaNama(area.nama_area || '');
    setAreaUrutan(area.urutan !== null && area.urutan !== undefined ? String(area.urutan) : '');
    setAreaIsActive(area.is_active !== false);
    setAreaError(null);
    setAreaSuccess(null);
  };

  const handleSaveArea = async (e) => {
    e.preventDefault();
    setAreaError(null);
    setAreaSuccess(null);
    setAreaSaving(true);

    const payload = {
      nomor: areaNomor.trim(),
      nama_area: areaNama.trim(),
      urutan: areaUrutan !== '' ? parseInt(areaUrutan, 10) : null,
      is_active: areaIsActive,
    };

    try {
      const res = editingArea
        ? await api.put(`/room-areas/${editingArea.id}`, payload)
        : await api.post('/room-areas', payload);

      if (res.success) {
        const saved = res.data;
        setAreaSuccess(res.message || (editingArea ? 'Area ruangan berhasil diperbarui.' : 'Area ruangan baru berhasil ditambahkan.'));
        // Jika dibuat dari dalam form Tambah/Edit Ruangan dan area belum dipilih, otomatis pilih area baru
        if (!editingArea && showForm && !areaId && saved?.id) {
          setAreaId(saved.id);
        }
        resetAreaForm();
        await Promise.all([fetchAreas(), fetchRooms()]);
      }
    } catch (err) {
      if (err.errors) {
        setAreaError(Object.values(err.errors).flat().join(' '));
      } else {
        setAreaError(err.message || 'Gagal menyimpan area ruangan.');
      }
    } finally {
      setAreaSaving(false);
    }
  };

  const handleToggleAreaStatus = async (area) => {
    setAreaError(null);
    setAreaSuccess(null);
    try {
      const res = await api.put(`/room-areas/${area.id}`, {
        nomor: area.nomor,
        nama_area: area.nama_area,
        urutan: area.urutan,
        is_active: !area.is_active,
      });
      if (res.success) {
        setAreaSuccess(`Area "${area.nama_area}" ${!area.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
        await fetchAreas();
      }
    } catch (err) {
      setAreaError(err.message || 'Gagal mengubah status area.');
    }
  };

  const handleDeleteArea = async (area) => {
    const roomsCount = Number(area.rooms_count || 0);
    const detailMsg = roomsCount > 0
      ? `Area "${area.nomor} ${area.nama_area}" masih memiliki ${roomsCount} ruangan. Menghapus area tidak menghapus ruangan tersebut, tetapi status areanya menjadi "Belum ada area". Lanjutkan?`
      : `Apakah Anda yakin ingin menghapus area "${area.nomor} ${area.nama_area}"?`;

    if (!(await confirm({
      title: 'Hapus Area Ruangan',
      message: detailMsg,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      type: 'danger'
    }))) {
      return;
    }

    setAreaError(null);
    setAreaSuccess(null);
    try {
      const res = await api.delete(`/room-areas/${area.id}`);
      if (res.success) {
        if (editingArea?.id === area.id) {
          resetAreaForm();
        }
        if (selectedAreaFilter === area.id) {
          setSelectedAreaFilter('');
        }
        if (areaId === area.id) {
          setAreaId('');
        }
        setAreaSuccess(res.message || 'Area ruangan berhasil dihapus.');
        await Promise.all([fetchAreas(), fetchRooms()]);
      }
    } catch (err) {
      setAreaError(err.message || 'Gagal menghapus area ruangan.');
    }
  };

  const selectableAreas = areas.filter(a => a.is_active !== false || a.id === areaId);

  return (
    <div>
      {showBulkPrint && <BulkQrPrint onClose={() => setShowBulkPrint(false)} />}

      <div className="flex-header">
        <div>
          <h1 style={{ fontSize: '1.75rem', margin: 0, fontWeight: 700 }}>Kelola Ruangan</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manajemen ruangan, area, template checklist, dan cetak massal QR Code</p>
        </div>
        {!showForm && !previewingRoom && (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" onClick={handleOpenAreaModal} style={{ display: 'inline-flex', gap: '6px' }}>
              <Layers size={16} /> Kelola Area
            </button>
            <button className="btn btn-secondary" onClick={() => setShowBulkPrint(true)} style={{ display: 'inline-flex', gap: '6px' }}>
              <Printer size={16} /> Cetak Massal QR Code
            </button>
            <button className="btn btn-primary" onClick={handleOpenNewForm} style={{ display: 'inline-flex', gap: '6px' }}>
              <Plus size={16} /> Tambah Ruangan
            </button>
          </div>
        )}
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <Check size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-danger">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* FILTER PANEL */}
      {!showForm && !previewingRoom && (
        <div className="glass-panel" style={{ padding: '16px 20px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-end', flexWrap: 'wrap' }}>

            {/* Pencarian */}
            <div style={{ flex: '1', minWidth: '200px', maxWidth: '260px' }}>
              <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '5px', display: 'block' }}>Cari Ruangan</label>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Nama, kode, atau area..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ height: '36px', fontSize: '0.88rem', paddingLeft: '30px' }}
                />
              </div>
            </div>

            {/* Filter Gedung */}
            <div style={{ flex: '1', minWidth: '200px', maxWidth: '280px' }}>
              <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '5px', display: 'block' }}>Filter Gedung</label>
              <select
                className="form-control form-select"
                value={selectedBuildingFilter}
                onChange={(e) => setSelectedBuildingFilter(e.target.value)}
                style={{ height: '36px', fontSize: '0.88rem' }}
              >
                <option value="">Semua Gedung</option>
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
            </div>

            {/* Filter Area */}
            <div style={{ flex: '1', minWidth: '200px', maxWidth: '260px' }}>
              <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '5px', display: 'block' }}>Filter Area</label>
              <select
                className="form-control form-select"
                value={selectedAreaFilter}
                onChange={(e) => setSelectedAreaFilter(e.target.value)}
                style={{ height: '36px', fontSize: '0.88rem' }}
              >
                <option value="">Semua Area</option>
                <option value="__no_area__">— Belum ada area —</option>
                {areas.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.nomor} {a.nama_area}{a.is_active === false ? ' (Non-aktif)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset & Counter */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', paddingBottom: '1px' }}>
              {hasActiveFilter && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleResetFilters}
                  style={{ height: '36px', whiteSpace: 'nowrap' }}
                >
                  <X size={13} /> Reset Filter
                </button>
              )}
              <div style={{
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                padding: '0 12px',
                background: hasActiveFilter ? 'rgba(14, 49, 146, 0.07)' : 'rgba(0,0,0,0.03)',
                borderRadius: 'var(--radius-lg)',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: hasActiveFilter ? 'var(--primary)' : 'var(--text-muted)',
                whiteSpace: 'nowrap',
                gap: '6px',
              }}>
                <span style={{
                  width: '20px', height: '20px', borderRadius: '50%',
                  background: hasActiveFilter ? 'var(--primary)' : 'var(--text-muted)',
                  color: 'white', display: 'inline-flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700
                }}>{filteredRooms.length}</span>
                ruangan ditemukan
              </div>
            </div>

          </div>
        </div>
      )}

      {/* CREATE/EDIT FORM (Floating Pop-up) */}
      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div 
            className="glass-panel" 
            style={{ maxWidth: '640px', width: '92vw', maxHeight: '88vh', overflowY: 'auto', padding: '28px', borderRadius: 'var(--radius-2xl)', background: '#ffffff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {editingRoom ? 'Edit Data Ruangan' : 'Tambah Ruangan'}
                </span>
                <h2 className="modal-title" style={{ marginTop: '2px' }}>
                  {editingRoom ? 'Edit Ruangan' : 'Tambah Ruangan Baru'}
                </h2>
              </div>
              <button 
                type="button" 
                className="modal-close-btn" 
                onClick={() => setShowForm(false)}
                title="Tutup formulir"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="grid-2-cols" style={{ gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>Nama Ruangan *</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)} 
                      placeholder="Contoh: R. Sterilisasi A"
                      required 
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>Kode Ruang (Unik) *</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={code} 
                      onChange={(e) => setCode(e.target.value)} 
                      placeholder="Contoh: STR-A"
                      required 
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                    <label className="form-label" style={{ fontWeight: 700, margin: 0 }}>Area Ruangan *</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleOpenAreaModal}
                      style={{ fontSize: '0.75rem', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Layers size={12} /> Kelola Area
                    </button>
                  </div>
                  <select
                    className="form-control form-select"
                    value={areaId}
                    onChange={(e) => setAreaId(e.target.value)}
                    required
                  >
                    <option value="" disabled>Pilih Area</option>
                    {selectableAreas.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.nomor} {a.nama_area}{a.is_active === false ? ' (Non-aktif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid-2-cols" style={{ gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>Lantai</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      value={floor} 
                      onChange={(e) => setFloor(e.target.value)} 
                      min="1"
                      placeholder="Opsional"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>Gedung *</label>
                    <select 
                      className="form-control form-select"
                      value={buildingId}
                      onChange={(e) => setBuildingId(e.target.value)}
                      required
                    >
                      <option value="" disabled>Pilih Gedung</option>
                      {buildings.map(b => (
                        <option key={b.id} value={b.id}>{b.name || b.nama_gedung} ({b.code || b.kode_gedung})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700 }}>Template Checklist Kebersihan (Otomatisasi Massal)</label>
                  <select
                    className="form-control form-select"
                    value={checklistTemplateId}
                    onChange={(e) => setChecklistTemplateId(e.target.value)}
                  >
                    <option value="">— Gunakan Jadwal Kustom / Tanpa Template —</option>
                    {templates.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.nama_template} ({t.items?.length || 0} item kebersihan standar)
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                    Jika dipilih, ruangan ini akan otomatis mengadopsi seluruh item kebersihan dari template setiap hari.
                  </span>
                </div>

                {/* CHECKLIST TAMBAHAN KHUSUS RUANGAN */}
                <div style={{ background: 'rgba(14, 49, 146, 0.03)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '14px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', marginBottom: '4px' }}>
                    Checklist Tambahan Khusus Ruangan
                  </div>
                  {!editingRoom ? (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Simpan ruangan terlebih dahulu untuk menambahkan item checklist tambahan khusus ruangan ini.
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                        Otomatis masuk ke seluruh shift aktif gedung (Pagi & Siang, Weekday & Weekend) khusus ruangan ini.
                      </div>

                      {customChecklistError && (
                        <div className="alert alert-danger" style={{ padding: '8px 12px', fontSize: '0.8rem', marginBottom: '10px' }}>
                          <ShieldAlert size={14} /> <span>{customChecklistError}</span>
                        </div>
                      )}

                      {loadingRoomChecklists ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '6px 0' }}>Memuat checklist...</div>
                      ) : (
                        <>
                          {roomTemplateItems.length > 0 && (
                            <div style={{ marginBottom: '10px' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                Dari Template ({roomTemplateItems.length})
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {roomTemplateItems.map(it => (
                                  <span
                                    key={it.id}
                                    style={{ fontSize: '0.74rem', padding: '3px 8px', borderRadius: '999px', background: '#e2e8f0', color: '#334155', fontWeight: 600 }}
                                  >
                                    {it.nama_item}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div style={{ marginBottom: '10px' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', marginBottom: '4px' }}>
                              Tambahan Khusus Ruangan ({roomCustomItems.length})
                            </div>
                            {roomCustomItems.length === 0 ? (
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Belum ada checklist tambahan khusus ruangan ini.</div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {roomCustomItems.map(it => (
                                  <div
                                    key={it.checklist_item_id}
                                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', background: '#ffffff', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '6px 10px' }}
                                  >
                                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                      {it.nama_item}
                                      <span style={{ marginLeft: '8px', fontSize: '0.7rem', padding: '1px 7px', borderRadius: '999px', background: 'rgba(15, 118, 110, 0.12)', color: '#0f766e', fontWeight: 700, textTransform: 'capitalize' }}>
                                        {it.frekuensi}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => handleDeleteCustomChecklist(it)}
                                      style={{ padding: '4px', color: 'var(--danger)' }}
                                      title="Hapus checklist tambahan dari ruangan ini"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="form-control"
                          value={customItemName}
                          onChange={(e) => setCustomItemName(e.target.value)}
                          placeholder="Contoh: Lap kaca pintu utama lobby"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomChecklist();
                            }
                          }}
                          style={{ flex: '1', minWidth: '180px', height: '36px', fontSize: '0.85rem' }}
                        />
                        <select
                          className="form-control form-select"
                          value={customItemFreq}
                          onChange={(e) => setCustomItemFreq(e.target.value)}
                          style={{ width: '115px', height: '36px', fontSize: '0.82rem' }}
                        >
                          <option value="harian">Harian</option>
                          <option value="mingguan">Mingguan</option>
                          <option value="bulanan">Bulanan</option>
                        </select>
                        {customItemFreq === 'mingguan' && (
                          <select
                            className="form-control form-select"
                            value={customItemDayOfWeek}
                            onChange={(e) => setCustomItemDayOfWeek(e.target.value)}
                            style={{ width: '100px', height: '36px', fontSize: '0.82rem' }}
                          >
                            <option value="1">Senin</option>
                            <option value="2">Selasa</option>
                            <option value="3">Rabu</option>
                            <option value="4">Kamis</option>
                            <option value="5">Jumat</option>
                            <option value="6">Sabtu</option>
                            <option value="0">Minggu</option>
                          </select>
                        )}
                        {customItemFreq === 'bulanan' && (
                          <input
                            type="number"
                            className="form-control"
                            min="1"
                            max="31"
                            value={customItemDayOfMonth}
                            onChange={(e) => setCustomItemDayOfMonth(e.target.value)}
                            placeholder="Tgl"
                            style={{ width: '70px', height: '36px', fontSize: '0.82rem' }}
                          />
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={handleAddCustomChecklist}
                          disabled={savingCustomItem}
                          style={{ height: '36px', padding: '0 12px', fontWeight: 700, whiteSpace: 'nowrap' }}
                        >
                          <Plus size={14} /> {savingCustomItem ? 'Menyimpan...' : 'Tambah'}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* KOORDINAT & GEOFENCE RUANGAN (OPSIONAL) */}
                <div style={{ background: 'rgba(0,0,0,0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                        Koordinat GPS Ruangan (Opsional)
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block' }}>
                        Kosongkan jika ruangan berada di dalam gedung (otomatis ikut gedung induk)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleGetMyCurrentLocation}
                      disabled={fetchingGps}
                      style={{ fontSize: '0.78rem', fontWeight: 600 }}
                    >
                      {fetchingGps ? 'Mendeteksi...' : 'Ambil Lokasi Saat Ini'}
                    </button>
                  </div>

                  <div className="grid-3-cols" style={{ gap: '10px' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600 }}>Latitude</label>
                      <input 
                        type="number" 
                        step="any"
                        className="form-control" 
                        value={latitude} 
                        onChange={(e) => setLatitude(e.target.value)} 
                        placeholder="-7.645550"
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600 }}>Longitude</label>
                      <input 
                        type="number" 
                        step="any"
                        className="form-control" 
                        value={longitude} 
                        onChange={(e) => setLongitude(e.target.value)} 
                        placeholder="112.693800"
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600 }}>Radius (m)</label>
                      <input 
                        type="number" 
                        className="form-control" 
                        value={radiusMeter} 
                        onChange={(e) => setRadiusMeter(e.target.value)} 
                        placeholder="30"
                        min="1"
                        max="5000"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" style={{ fontWeight: 700 }}>
                  Simpan Ruangan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR PREVIEW MODAL (Floating Pop-up) */}
      {previewingRoom && (
        <div className="modal-backdrop" onClick={() => setPreviewingRoom(null)}>
          <div 
            className="glass-panel" 
            style={{ maxWidth: '480px', width: '92vw', padding: '28px', borderRadius: 'var(--radius-2xl)', background: '#ffffff', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">QR Code Ruangan</h2>
              <button 
                type="button" 
                className="modal-close-btn" 
                onClick={() => setPreviewingRoom(null)}
                title="Tutup preview"
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#ffffff', padding: '16px', borderRadius: 'var(--radius-xl)', display: 'inline-flex', justifyContent: 'center', alignItems: 'center', width: '220px', height: '220px', border: '2px solid rgba(14, 49, 146, 0.1)', margin: '10px auto' }}>
              {loadingQr ? (
                <div className="spinner"></div>
              ) : qrCodeUrl ? (
                <img src={qrCodeUrl} alt="QR Code Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              ) : (
                <span style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>Gagal memuat QR Code</span>
              )}
            </div>

            <h3 style={{ margin: '14px 0 4px 0', fontSize: '1.2rem', fontWeight: 800 }}>
              {previewingRoom.name || previewingRoom.nama_ruangan}
            </h3>
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.88rem' }}>
              Kode: <strong>{previewingRoom.code || previewingRoom.kode_ruangan}</strong> • Area: {previewingRoom.area ? `${previewingRoom.area.nomor} ${previewingRoom.area.nama_area}` : 'Belum ada area'} • {(previewingRoom.floor || previewingRoom.lantai) ? `Lantai ${previewingRoom.floor || previewingRoom.lantai}` : 'Lantai belum diisi'} • Gedung: {previewingRoom.building?.nama_gedung || previewingRoom.building?.name}
            </p>

            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => handleDownloadQrCode(previewingRoom)}
                disabled={loadingQr}
                style={{ fontWeight: 700 }}
              >
                <Download size={16} /> Unduh File PNG
              </button>
              <button className="btn btn-secondary" onClick={() => setPreviewingRoom(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MASTER AREA MODAL (Floating Pop-up) */}
      {showAreaModal && (
        <div className="modal-backdrop" onClick={() => setShowAreaModal(false)}>
          <div
            className="glass-panel"
            style={{ maxWidth: '760px', width: '94vw', maxHeight: '88vh', overflowY: 'auto', padding: '26px', borderRadius: 'var(--radius-2xl)', background: '#ffffff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Master Data
                </span>
                <h2 className="modal-title" style={{ marginTop: '2px' }}>Kelola Area Ruangan</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAreaModal(false)}
                title="Tutup modal area"
              >
                <X size={20} />
              </button>
            </div>

            {areaSuccess && (
              <div className="alert alert-success" style={{ marginBottom: '14px' }}>
                <Check size={16} />
                <span>{areaSuccess}</span>
              </div>
            )}
            {areaError && (
              <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
                <ShieldAlert size={16} />
                <span>{areaError}</span>
              </div>
            )}

            {/* Form Tambah / Edit Area */}
            <form
              onSubmit={handleSaveArea}
              style={{
                background: 'rgba(14, 49, 146, 0.03)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-xl)',
                padding: '14px 16px',
                marginBottom: '18px'
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '10px' }}>
                {editingArea ? `Edit Area: ${editingArea.nomor} ${editingArea.nama_area}` : 'Tambah Area Baru'}
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ width: '95px', flexShrink: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.76rem', fontWeight: 600 }}>Nomor *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={areaNomor}
                    onChange={(e) => setAreaNomor(e.target.value)}
                    placeholder="mis. 1.5"
                    maxLength={10}
                    required
                    style={{ height: '36px', fontSize: '0.88rem' }}
                  />
                </div>
                <div style={{ flex: '1', minWidth: '180px' }}>
                  <label className="form-label" style={{ fontSize: '0.76rem', fontWeight: 600 }}>Nama Area *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={areaNama}
                    onChange={(e) => setAreaNama(e.target.value)}
                    placeholder="mis. PRODUKSI UTAMA"
                    maxLength={100}
                    required
                    style={{ height: '36px', fontSize: '0.88rem' }}
                  />
                </div>
                <div style={{ width: '95px', flexShrink: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.76rem', fontWeight: 600 }}>Urutan</label>
                  <input
                    type="number"
                    className="form-control"
                    value={areaUrutan}
                    onChange={(e) => setAreaUrutan(e.target.value)}
                    placeholder="Auto"
                    min="1"
                    max="9999"
                    style={{ height: '36px', fontSize: '0.88rem' }}
                  />
                </div>
                {editingArea && (
                  <div style={{ width: '115px', flexShrink: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.76rem', fontWeight: 600 }}>Status</label>
                    <select
                      className="form-control form-select"
                      value={areaIsActive ? '1' : '0'}
                      onChange={(e) => setAreaIsActive(e.target.value === '1')}
                      style={{ height: '36px', fontSize: '0.85rem' }}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Non-aktif</option>
                    </select>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={areaSaving}
                    style={{ height: '36px', padding: '0 14px', fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    <Plus size={14} /> {areaSaving ? 'Menyimpan...' : (editingArea ? 'Simpan' : 'Tambah')}
                  </button>
                  {editingArea && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={resetAreaForm}
                      style={{ height: '36px', padding: '0 12px' }}
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>
            </form>

            {/* Tabel Daftar Area */}
            <div className="table-container" style={{ maxHeight: '340px', overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '68px' }}>Urutan</th>
                    <th style={{ width: '80px' }}>Nomor</th>
                    <th>Nama Area</th>
                    <th style={{ width: '100px' }}>Ruangan</th>
                    <th style={{ width: '100px' }}>Status</th>
                    <th style={{ width: '100px' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {areas.map(area => (
                    <tr key={area.id}>
                      <td><code>#{area.urutan ?? '-'}</code></td>
                      <td style={{ fontWeight: 600 }}>{area.nomor}</td>
                      <td style={{ fontWeight: 600 }}>{area.nama_area}</td>
                      <td>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {area.rooms_count ?? 0} ruangan
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleAreaStatus(area)}
                          className={`role-badge ${area.is_active !== false ? 'role-cs' : 'role-admin'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          title="Klik untuk ubah status aktif/non-aktif"
                        >
                          {area.is_active !== false ? 'Aktif' : 'Non-aktif'}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleEditArea(area)}
                            style={{ padding: '5px' }}
                            title="Edit Area"
                            aria-label={`Edit area ${area.nama_area}`}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleDeleteArea(area)}
                            style={{ padding: '5px', color: 'var(--danger)' }}
                            title="Hapus Area"
                            aria-label={`Hapus area ${area.nama_area}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {areas.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        Belum ada master area ruangan. Tambahkan area baru di form atas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="modal-footer" style={{ marginTop: '16px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowAreaModal(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIST ROOMS */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <div className="spinner"></div>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Ruangan</th>
                <th>Kode</th>
                <th>Lantai</th>
                <th>Gedung</th>
                <th>Geofence GPS</th>
                <th>Template Checklist</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRooms.map((r, idx) => {
                const areaKey = r.room_area_id || r.area?.id || '__none__';
                const prevRoom = idx > 0 ? filteredRooms[idx - 1] : null;
                const prevKey = prevRoom ? (prevRoom.room_area_id || prevRoom.area?.id || '__none__') : null;
                const isNewGroup = idx === 0 || areaKey !== prevKey;
                return (
                <React.Fragment key={r.id}>
                {isNewGroup && (
                  <tr>
                    <td colSpan="8" style={{ background: 'rgba(37, 99, 235, 0.06)', fontWeight: 700, fontSize: '0.82rem', letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--primary)', padding: '10px 16px' }}>
                      {areaKey === '__none__'
                        ? 'Belum ada area'
                        : `${r.area?.nomor || ''} ${r.area?.nama_area || r.area_name || ''}`.trim()}
                      <span style={{ marginLeft: '10px', fontWeight: 500, textTransform: 'none', letterSpacing: 0, color: 'var(--text-muted)' }}>
                        {areaCounts[areaKey]} ruangan
                      </span>
                    </td>
                  </tr>
                )}
                <tr>
                  <td style={{ fontWeight: 600 }}>{r.name || r.nama_ruangan}</td>
                  <td><code>{r.code || r.kode_ruangan}</code></td>
                  <td>{(r.floor || r.lantai) ? `Lantai ${r.floor || r.lantai}` : '-'}</td>
                  <td>{r.building?.nama_gedung || r.building?.name || '-'}</td>
                  <td>
                    {r.latitude !== null && r.longitude !== null ? (
                      <span className="role-badge role-cs" style={{ fontSize: '0.72rem', textTransform: 'none' }} title={`Lat: ${r.latitude}, Lng: ${r.longitude}, Rad: ${r.radius_meter || 30}m`}>
                        Khusus ({r.radius_meter || 30}m)
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Ikut Gedung
                      </span>
                    )}
                  </td>
                  <td>
                    {r.template_name || r.template?.nama_template ? (
                      <span className="role-badge role-supervisor" style={{ fontSize: '0.75rem', textTransform: 'none' }}>
                        {r.template_name || r.template?.nama_template}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Kustom</span>
                    )}
                  </td>
                  <td>
                    <span className={`role-badge ${r.is_active ? 'role-cs' : 'role-admin'}`}>
                      {r.is_active ? 'Aktif' : 'Non-aktif'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        onClick={() => handleOpenEditForm(r)}
                        style={{ padding: '6px' }}
                        title="Edit Ruangan"
                        aria-label={`Edit ruangan ${r.name}`}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        onClick={() => handleViewQrCode(r)}
                        style={{ padding: '6px', color: 'var(--secondary)' }}
                        title="Preview QR Code"
                        aria-label={`Pratinjau QR Code ruangan ${r.name}`}
                      >
                        <QrCode size={14} />
                      </button>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        onClick={() => handleDelete(r.id)}
                        style={{ padding: '6px', color: 'var(--danger)' }}
                        title="Hapus Ruangan"
                        aria-label={`Hapus ruangan ${r.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
                </React.Fragment>
                );
              })}
              {filteredRooms.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 24px' }}>
                    {hasActiveFilter
                      ? 'Tidak ada ruangan yang cocok dengan filter yang dipilih.'
                      : 'Belum ada data ruangan.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
