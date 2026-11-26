import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../utils/api';
import { 
  ClipboardCheck, 
  QrCode, 
  FileText, 
  Check, 
  AlertTriangle, 
  Play, 
  HelpCircle, 
  Image as ImageIcon, 
  Zap, 
  Sparkles, 
  FlaskConical, 
  Camera, 
  RefreshCw,
  Search,
  Filter,
  X,
  Building2,
  RotateCcw,
  Clock,
  CheckCircle2,
  Send
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { compressImage } from '../utils/imageCompressor';

export default function CsTasks({ 
  scannedTaskData, 
  setScannedTaskData, 
  openScanModalOnMount, 
  setOpenScanModalOnMount, 
  onOpenAdhocTasks, 
  onNavigateDashboard 
}) {
  const [tasks, setTasks] = useState([]);
  const [adhocCount, setAdhocCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBuilding, setFilterBuilding] = useState('all');
  const [filterShift, setFilterShift] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterFrequency, setFilterFrequency] = useState('all');

  const getFrequencyLabel = (task) => {
    const f = (task.frekuensi || task.frequency || task.schedule?.frekuensi || 'harian').toLowerCase();
    if (f === 'mingguan' || f === 'weekly') {
      const dayName = task.day_of_week || (task.hari_minggu !== undefined && task.hari_minggu !== null ? ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][task.hari_minggu] : 'Mingguan');
      return `Mingguan (${dayName})`;
    }
    if (f === 'bulanan' || f === 'monthly') {
      const tgl = task.tanggal_bulan || task.schedule?.tanggal_bulan || 1;
      return `Bulanan (Tgl ${tgl})`;
    }
    return 'Harian';
  };

  const getFrequencyBadgeStyle = (task) => {
    const f = (typeof task === 'string' ? task : (task.frekuensi || task.frequency || task.schedule?.frekuensi || 'harian')).toLowerCase();
    if (f === 'mingguan' || f === 'weekly') {
      return { background: 'rgba(124, 58, 237, 0.12)', color: '#7c3aed', border: '1px solid rgba(124, 58, 237, 0.3)' };
    }
    if (f === 'bulanan' || f === 'monthly') {
      return { background: 'rgba(16, 185, 129, 0.12)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)' };
    }
    return { background: 'rgba(14, 49, 146, 0.08)', color: 'var(--primary)', border: '1px solid rgba(14, 49, 146, 0.2)' };
  };

  // Active Task filling state
  const [activeTask, setActiveTask] = useState(null); // The task currently being filled
  const [checklistItems, setChecklistItems] = useState([]); // Items retrieved from scan
  const [checklistResults, setChecklistResults] = useState({}); // { [itemId]: { status: true, notes: '' } }
  const [barcodePhoto, setBarcodePhoto] = useState(null);
  const [barcodePhotoName, setBarcodePhotoName] = useState('');
  const [fotoBeforeFiles, setFotoBeforeFiles] = useState([null, null, null, null]);
  const [fotoBeforePreviews, setFotoBeforePreviews] = useState([null, null, null, null]);
  const [fotoAfterFiles, setFotoAfterFiles] = useState([null, null, null, null]);
  const [fotoAfterPreviews, setFotoAfterPreviews] = useState([null, null, null, null]);
  const [gpsState, setGpsState] = useState({
    latitude: null,
    longitude: null,
    accuracy: null,
    capturedAt: null,
    ready: false,
    error: null,
  });
  const [submissionNotes, setSubmissionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // QR Scanning Simulation state
  const [scanningTask, setScanningTask] = useState(null);
  const [scanBarcodeFile, setScanBarcodeFile] = useState(null);
  const [scanBarcodeFileName, setScanBarcodeFileName] = useState('');
  const [scanBarcodePreview, setScanBarcodePreview] = useState('');
  const [lockedTask, setLockedTask] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);
  const [html5QrCodeInstance, setHtml5QrCodeInstance] = useState(null);
  const [scannerError, setScannerError] = useState(null);

  // Room Camera realtime capture states
  const [showRoomCamera, setShowRoomCamera] = useState(false);
  const [roomCameraActive, setRoomCameraActive] = useState(false);
  const [roomCameraStream, setRoomCameraStream] = useState(null);
  const [roomCameraSlot, setRoomCameraSlot] = useState({ slotIndex: 0, mode: 'before' });
  const [liveTime, setLiveTime] = useState('');

  const getGeolocation = () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({
          latitude: null,
          longitude: null,
          accuracy: null,
          capturedAt: null,
          ready: false,
          error: 'Geolocation tidak didukung browser.',
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            capturedAt: new Date().toISOString(),
            ready: true,
            error: null,
          });
        },
        (error) => {
          console.error('Error getting geolocation:', error);
          resolve({
            latitude: null,
            longitude: null,
            accuracy: null,
            capturedAt: null,
            ready: false,
            error: error.message || 'Gagal mendapatkan lokasi GPS.',
          });
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    });
  };

  const isCurrentTimeSlot = (start, end) => {
    if (!start || !end) return false;
    try {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      
      const [sH, sM] = start.split(':').map(Number);
      const [eH, eM] = end.split(':').map(Number);
      
      const startMinutes = sH * 60 + (sM || 0);
      const endMinutes = eH * 60 + (eM || 0);
      
      return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
    } catch (e) {
      return false;
    }
  };

  const refreshGeolocation = async () => {
    const newGpsState = await getGeolocation();
    setGpsState(newGpsState);
    return newGpsState;
  };

  const getFormattedDateTime = () => {
    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const day = now.getDate();
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    const timezoneOffset = now.getTimezoneOffset();
    let tz = 'WIB';
    if (timezoneOffset === -480) tz = 'WITA';
    else if (timezoneOffset === -540) tz = 'WIT';
    else if (timezoneOffset === 0) tz = 'UTC';
    
    return `${day} ${month} ${year} ${hours}:${minutes}:${seconds} ${tz}`;
  };

  const drawWatermark = (imageElement, gps) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = imageElement.naturalWidth || imageElement.width;
    canvas.height = imageElement.naturalHeight || imageElement.height;
    
    ctx.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
    
    const overlayHeight = Math.max(64, canvas.height * 0.18);
    const paddingX = Math.max(14, canvas.width * 0.03);
    const paddingY = Math.max(12, canvas.height * 0.03);
    const fontSize = Math.max(12, canvas.height * 0.034);
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, canvas.height - overlayHeight, canvas.width, overlayHeight);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = `${fontSize}px Arial, sans-serif`;
    ctx.textBaseline = 'top';
    
    const dateText = `Waktu: ${getFormattedDateTime()}`;
    const latText = gps.ready && gps.latitude !== null ? `Lat: ${gps.latitude.toFixed(7)}` : 'Lat: -';
    const lngText = gps.ready && gps.longitude !== null ? `Lng: ${gps.longitude.toFixed(7)}` : 'Lng: -';
    const accuracyText = gps.ready && gps.accuracy !== null ? `Akurasi: ${gps.accuracy.toFixed(1)} m` : 'Akurasi: -';
    const lineHeight = fontSize * 1.3;
    
    ctx.fillText(dateText, paddingX, canvas.height - overlayHeight + paddingY);
    ctx.fillText(latText, paddingX, canvas.height - overlayHeight + paddingY + lineHeight);
    ctx.fillText(lngText, paddingX, canvas.height - overlayHeight + paddingY + lineHeight * 2);
    ctx.fillText(accuracyText, paddingX, canvas.height - overlayHeight + paddingY + lineHeight * 3);
    
    ctx.fillStyle = '#22c55e';
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('CAMS GPS Proof', canvas.width - paddingX, canvas.height - paddingY - fontSize);
    ctx.textAlign = 'left';
    
    return new Promise((resolve) => {
      canvas.toBlob(async (blob) => {
        try {
          const compressed = await compressImage(blob, 1600, 1000 * 1024);
          resolve(compressed || blob);
        } catch (e) {
          resolve(blob);
        }
      }, 'image/jpeg', 0.85);
    });
  };

  const handleStartRoomCamera = async (slotIndex, mode) => {
    setError(null);
    setSuccessMsg(null);
    setRoomCameraSlot({ slotIndex, mode });
    setShowRoomCamera(true);
    setRoomCameraActive(true);

    const gps = await refreshGeolocation();
    setGpsState(gps);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setRoomCameraStream(stream);

      setTimeout(() => {
        const videoElement = document.getElementById('room-video');
        if (videoElement) {
          videoElement.srcObject = stream;
        }
      }, 300);
    } catch (err) {
      console.error('Error opening room camera:', err);
      setError('Gagal mengakses kamera. Silakan berikan izin kamera atau gunakan input kamera langsung.');
      setShowRoomCamera(false);
      setRoomCameraActive(false);
    }
  };

  const handleCloseRoomCamera = () => {
    if (roomCameraStream) {
      roomCameraStream.getTracks().forEach(track => track.stop());
      setRoomCameraStream(null);
    }
    setRoomCameraActive(false);
    setShowRoomCamera(false);
  };

  const handleCaptureRoomPhoto = async (slotIndex, mode) => {
    const videoElement = document.getElementById('room-video');
    if (!videoElement) {
      setError('Kamera tidak aktif.');
      handleCloseRoomCamera();
      return;
    }

    try {
      const gps = gpsState.ready ? gpsState : await refreshGeolocation();
      if (!gps.ready) {
        setError('GPS belum tersedia. Pastikan izin lokasi diberikan sebelum mengambil foto.');
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = videoElement.videoWidth || 640;
      canvas.height = videoElement.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

      const img = new Image();
      img.src = canvas.toDataURL('image/jpeg');
      await new Promise(resolve => img.onload = resolve);

      const watermarkedBlob = await drawWatermark(img, gps);
      const fileName = `kamera-after-${slotIndex + 1}-${activeTask.id.substring(0, 8)}.jpg`;

      const newFiles = [...fotoAfterFiles];
      const newPreviews = [...fotoAfterPreviews];
      newFiles[slotIndex] = watermarkedBlob;
      newPreviews[slotIndex] = URL.createObjectURL(watermarkedBlob);
      setFotoAfterFiles(newFiles);
      setFotoAfterPreviews(newPreviews);

      handleCloseRoomCamera();
      setSuccessMsg('Foto bukti berhasil diambil dengan GPS & watermark waktu.');
    } catch (err) {
      console.error('Error capturing photo:', err);
      setError('Gagal mengambil gambar dari kamera.');
      handleCloseRoomCamera();
    }
  };

  const handlePhotoFileChange = async (slotIndex, mode, file) => {
    if (!file) return;
    setError(null);

    const gps = gpsState.ready ? gpsState : await refreshGeolocation();
    if (!gps.ready) {
      setError('GPS belum tersedia. Pastikan izin lokasi diberikan sebelum mengunggah foto.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const img = new Image();
        img.src = e.target.result;
        await new Promise(resolve => img.onload = resolve);

        const watermarkedBlob = await drawWatermark(img, gps);
        const previewUrl = URL.createObjectURL(watermarkedBlob);

        if (mode === 'before') {
          const newFiles = [...fotoBeforeFiles];
          const newPreviews = [...fotoBeforePreviews];
          newFiles[slotIndex] = watermarkedBlob;
          newPreviews[slotIndex] = previewUrl;
          setFotoBeforeFiles(newFiles);
          setFotoBeforePreviews(newPreviews);
        } else {
          const newFiles = [...fotoAfterFiles];
          const newPreviews = [...fotoAfterPreviews];
          newFiles[slotIndex] = watermarkedBlob;
          newPreviews[slotIndex] = previewUrl;
          setFotoAfterFiles(newFiles);
          setFotoAfterPreviews(newPreviews);
        }

        setSuccessMsg('Foto bukti diunggah dan dibubuhi watermark waktu & lokasi!');
      } catch (err) {
        console.error('Error drawing watermark on uploaded file:', err);
        setError('Gagal memproses file. Pastikan file merupakan gambar yang valid.');
      }
    };
    reader.readAsDataURL(file);
  };

  const stopScanner = async () => {
    if (html5QrCodeInstance && html5QrCodeInstance.isScanning) {
      try {
        await html5QrCodeInstance.stop();
      } catch (err) {
        console.error("Failed to stop scanner:", err);
      }
    }
    setScannerActive(false);
  };

  const handleCloseScanner = async () => {
    if (html5QrCodeInstance && html5QrCodeInstance.isScanning) {
      try {
        await html5QrCodeInstance.stop();
      } catch (err) {
        console.error("Failed to stop scanner:", err);
      }
    }
    setHtml5QrCodeInstance(null);
    setScanningTask(null);
    setShowScanner(false);
    setScannerError(null);
  };

  // Start HTML5 QR Code live camera scanner for CS Tasks
  useEffect(() => {
    if (showScanner && scanningTask) {
      const scannerId = 'cs-room-scanner';
      const html5QrCode = new Html5Qrcode(scannerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.QR_CODE
        ],
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true
        },
        verbose: false
      });
      setHtml5QrCodeInstance(html5QrCode);

      const config = { 
        fps: 30, 
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const qrboxEdgeSize = Math.floor(minEdge * 0.88);
          return {
            width: Math.max(qrboxEdgeSize, 260),
            height: Math.max(qrboxEdgeSize, 260)
          };
        },
        aspectRatio: 1.0,
        videoConstraints: {
          facingMode: { ideal: "environment" },
          focusMode: "continuous",
          width: { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 }
        }
      };

      html5QrCode.start(
        { facingMode: 'environment' },
        config,
        async (decodedText) => {
          const cleanText = decodedText.trim();
          let parsed = null;
          let scannedRoomId = '';
          let scannedToken = '';
          let scannedCode = '';
          let scannedName = '';

          try {
            parsed = JSON.parse(cleanText);
            scannedRoomId = (parsed.room_id || parsed.r || '').trim().toLowerCase();
            scannedToken = (parsed.token || parsed.t || '').trim().toLowerCase();
            scannedCode = (parsed.code || parsed.c || parsed.kode_ruangan || '').trim().toLowerCase();
            scannedName = (parsed.name || parsed.n || parsed.nama_ruangan || '').trim().toLowerCase();
          } catch (e) {
            scannedRoomId = cleanText.toLowerCase();
            scannedToken = cleanText.toLowerCase();
          }

          const targetRoomCode = (scanningTask.room?.code || scanningTask.room?.kode_ruangan || '').trim().toLowerCase();
          const targetRoomId = (scanningTask.room_id || scanningTask.room?.id || '').trim().toLowerCase();
          const targetRoomToken = (scanningTask.room?.qr_code_token || '').trim().toLowerCase();
          const targetRoomName = (scanningTask.room?.name || scanningTask.room?.nama_ruangan || 'Ruangan Terkait').trim();
          const cleanLower = cleanText.toLowerCase();

          // Normalisasi nama ruangan (hilangkan awalan "ruang " atau "r. " agar fleksibel)
          const stripPrefix = (str) => (str || '').replace(/^(ruang|r\.)\s+/i, '').trim().toLowerCase();
          const normTargetName = stripPrefix(targetRoomName);
          const normScannedName = stripPrefix(scannedName);

          // Cek kecocokan berdasarkan Token, ID Ruangan, Kode Ruangan, atau Nama
          const isMatch = (
            (targetRoomToken && (scannedToken === targetRoomToken || cleanLower.includes(targetRoomToken))) ||
            (targetRoomId && (scannedRoomId === targetRoomId || cleanLower.includes(targetRoomId))) ||
            (targetRoomCode && (scannedCode === targetRoomCode || scannedRoomId === targetRoomCode || cleanLower.includes(targetRoomCode))) ||
            (normTargetName && normScannedName && (normTargetName === normScannedName || normTargetName.includes(normScannedName) || normScannedName.includes(normTargetName))) ||
            (normTargetName && cleanLower.includes(normTargetName)) ||
            (!targetRoomToken && !targetRoomId) // Fallback ke backend jika data lokal belum lengkap
          );

          if (!isMatch) {
            setScannerError(`QR Code tidak cocok! Anda memindai QR ruangan lain, sedangkan tugas ini adalah untuk '${targetRoomName}' (${(targetRoomCode || '-').toUpperCase()}).`);
            return;
          }

          try {
            await html5QrCode.stop().catch(() => {});
            setHtml5QrCodeInstance(null);
            setLoading(true);

            let currentGps = { latitude: null, longitude: null, accuracy: null };
            try {
              if (navigator.geolocation) {
                currentGps = await new Promise((resolve) => {
                  navigator.geolocation.getCurrentPosition(
                    (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }),
                    () => resolve({ latitude: null, longitude: null, accuracy: null }),
                    { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
                  );
                });
              }
            } catch (e) {}

            if (currentGps.latitude !== null && currentGps.longitude !== null) {
              setGpsState({
                latitude: currentGps.latitude,
                longitude: currentGps.longitude,
                accuracy: currentGps.accuracy,
                capturedAt: new Date().toISOString(),
                ready: true,
                error: null,
              });
            }

            const payload = {
              room_id: scanningTask.room_id || scanningTask.room?.id,
              qr_code_token: scannedToken || cleanText,
              task_id: scanningTask.id,
              latitude: currentGps.latitude,
              longitude: currentGps.longitude,
              accuracy: currentGps.accuracy
            };

            const response = await api.post('/submissions/scan', payload);
            if (response.success) {
              setSuccessMsg(`QR Ruangan ${scanningTask.room?.name || ''} Terkonfirmasi! Silakan periksa item checklist. Foto bukti ruangan bersifat opsional (maks. 1 foto).`);
              setError(null);

              const items = (response.data.checklist_items || []).map(item => ({
                ...item,
                name: item.name || item.nama_item || ''
              }));
              setChecklistItems(items);

              const initialResults = {};
              items.forEach(item => {
                initialResults[item.id] = {
                  status: false,
                  notes: ''
                };
              });
              setChecklistResults(initialResults);
              setFotoAfterFiles([null, null, null, null]);
              setFotoAfterPreviews([null, null, null, null]);

              setActiveTask(response.data.task || scanningTask);
              setScanningTask(null);
              setShowScanner(false);
              setScannerError(null);
            }
          } catch (err) {
            setScannerError(err.message || 'Gagal memvalidasi QR Code ruangan.');
          } finally {
            setLoading(false);
          }
        },
        (errorMessage) => {
          // ignore frame scan errors
        }
      ).catch((err) => {
        console.error('Camera QR start error in CS Tasks:', err);
        setScannerError('Gagal mengakses kamera scanner. Pastikan izin kamera aktif pada browser.');
      });
    }

    return () => {
      if (html5QrCodeInstance && html5QrCodeInstance.isScanning) {
        html5QrCodeInstance.stop().catch(err => console.error(err));
      }
    };
  }, [showScanner, scanningTask]);
  useEffect(() => {
    let intervalId;
    if (showRoomCamera) {
      setLiveTime(getFormattedDateTime());
      intervalId = setInterval(() => {
        setLiveTime(getFormattedDateTime());
      }, 1000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [showRoomCamera]);
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => {
        setSuccessMsg(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Terima dan buka task otomatis yang baru saja dipindai dari Dashboard
  useEffect(() => {
    if (scannedTaskData) {
      const { task, checklist_items, barcodePhoto, barcodePhotoName } = scannedTaskData;
      setActiveTask(task);
      const items = (checklist_items || []).map(item => ({
        ...item,
        name: item.name || item.nama_item || ''
      }));
      setChecklistItems(items);

      const initialResults = {};
      items.forEach(item => {
        initialResults[item.id] = {
          status: false,
          notes: ''
        };
      });
      setChecklistResults(initialResults);

      if (barcodePhoto) {
        setBarcodePhoto(barcodePhoto);
      }
      if (barcodePhotoName) {
        setBarcodePhotoName(barcodePhotoName);
      }
      setFotoAfterFiles([null, null, null, null]);
      setFotoAfterPreviews([null, null, null, null]);

      setSuccessMsg(`Memuat lembar checklist kebersihan untuk ${task?.room?.name || 'ruangan'}. Silakan isi checklist.`);

      if (setScannedTaskData) {
        setScannedTaskData(null);
      }
      refreshGeolocation();
    }
  }, [scannedTaskData]);

  // Ambil lokasi GPS otomatis begitu lembar checklist dibuka (karena foto After kini opsional)
  useEffect(() => {
    if (activeTask && !gpsState.ready) {
      refreshGeolocation();
    }
  }, [activeTask?.id]);

  const fetchMyTasks = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [tasksRes, adhocRes] = await Promise.all([
        api.get('/tasks/my-tasks'),
        api.get('/adhoc-tasks?per_page=20', { cache: true })
      ]);

      if (tasksRes.success) {
        setTasks(tasksRes.data.data || tasksRes.data || []);
      }
      if (adhocRes.success) {
        const adhocList = adhocRes.data.data || adhocRes.data || [];
        const pendingOrActive = adhocList.filter(a => ['pending', 'in_progress', 'rejected'].includes(a.status));
        setAdhocCount(pendingOrActive.length);
      }
    } catch (err) {
      if (showLoading) setError(err.message || 'Gagal memuat tugas harian Anda.');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyTasks(true);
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

  const handleGlobalScan = () => {
    setError(null);
    setSuccessMsg(null);
    setScanBarcodeFile(null);
    setScanBarcodeFileName('');
    setScanBarcodePreview('');
    setLockedTask(false);
    setScanningTask(null);
    setShowScanner(true);
  };

  useEffect(() => {
    if (openScanModalOnMount) {
      handleGlobalScan();
      if (setOpenScanModalOnMount) {
        setOpenScanModalOnMount(false);
      }
    }
  }, [openScanModalOnMount]);

  // Open the barcode scanner step
  const handleScanQr = (task) => {
    setError(null);
    setSuccessMsg(null);
    setScanBarcodeFile(null);
    setScanBarcodeFileName('');
    setScanBarcodePreview('');
    setLockedTask(true);
    setScanningTask(task);
    setShowScanner(true);
  };

  // Simulate scanning for a specific task (Dev Mode)
  const simulateScanForTask = async (task) => {
    if (!task) return;
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const roomCode = task.room?.code || 'ROOM';
      const blob = await generateMockImage('barcode', roomCode);
      
      const payload = {
        room_id: task.room_id || task.room?.id,
        qr_code_token: task.room?.qr_code_token,
        task_id: task.id
      };

      const response = await api.post('/submissions/scan', payload);
      if (response.success) {
        setSuccessMsg(`[Simulasi] Berhasil melakukan scan QR Ruangan: ${task.room?.name}.`);
        setError(null);
        
        const items = (response.data.checklist_items || []).map(item => ({
          ...item,
          name: item.name || item.nama_item || ''
        }));
        setChecklistItems(items);
        
        const initialResults = {};
        items.forEach(item => {
          initialResults[item.id] = {
            status: false,
            notes: ''
          };
        });
        setChecklistResults(initialResults);
        
        setBarcodePhoto(blob);
        setBarcodePhotoName(`mock-barcode-${task.id.substring(0,8)}.png`);
        setFotoAfterFiles([null, null, null, null]);
        setFotoAfterPreviews([null, null, null, null]);
        
        setActiveTask(response.data.task || task);
        setScanningTask(null);
        setShowScanner(false);
      }
    } catch (err) {
      setError(err.message || 'Gagal melakukan simulasi scan.');
      setSuccessMsg(null);
    } finally {
      setLoading(false);
    }
  };

  // Mulai pengerjaan tugas langsung tanpa harus scan QR terlebih dahulu
  const handleStartTask = async (task) => {
    if (!task) return;
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = {
        room_id: task.room_id || task.room?.id,
        qr_code_token: task.room?.qr_code_token || null,
        task_id: task.id
      };

      const response = await api.post('/submissions/scan', payload);
      if (response.success) {
        setSuccessMsg(`Memulai pengerjaan ruangan: ${task.room?.name || 'Ruangan'}. Silakan periksa item checklist. Foto bukti ruangan bersifat opsional (maks. 1 foto).`);
        setError(null);
        
        const items = (response.data.checklist_items || []).map(item => ({
          ...item,
          name: item.name || item.nama_item || ''
        }));
        setChecklistItems(items);
        
        const initialResults = {};
        items.forEach(item => {
          initialResults[item.id] = {
            status: false,
            notes: ''
          };
        });
        setChecklistResults(initialResults);
        
        setBarcodePhoto(null);
        setBarcodePhotoName('');
        setFotoAfterFiles([null, null, null, null]);
        setFotoAfterPreviews([null, null, null, null]);
        
        setActiveTask(response.data.task || task);
      }
    } catch (err) {
      setError(err.message || 'Gagal memulai pengerjaan tugas.');
      setSuccessMsg(null);
    } finally {
      setLoading(false);
    }
  };

  // Resume an already in progress task (if CS refreshed the browser)
  const handleResumeTask = async (task) => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = {
        room_id: task.room_id || task.room?.id,
        qr_code_token: task.room?.qr_code_token || null,
        task_id: task.id
      };

      const response = await api.post('/submissions/scan', payload);
      if (response.success) {
        setError(null);
        setSuccessMsg(null);
        const items = (response.data.checklist_items || []).map(item => ({
          ...item,
          name: item.name || item.nama_item || ''
        }));
        setChecklistItems(items);
        
        const initialResults = {};
        items.forEach(item => {
          initialResults[item.id] = {
            status: false,
            notes: ''
          };
        });
        setChecklistResults(initialResults);
        
        setActiveTask(response.data.task || task);
      }
    } catch (err) {
      setError(err.message || 'Gagal melanjutkan pengerjaan tugas.');
      setSuccessMsg(null);
    } finally {
      setLoading(false);
    }
  };

  // Unique Buildings from tasks data
  const uniqueBuildings = useMemo(() => {
    const map = new Map();
    tasks.forEach(t => {
      if (t.room?.building) {
        map.set(t.room.building.id || t.room.building.name, t.room.building);
      }
    });
    return Array.from(map.values());
  }, [tasks]);

  // Unique Shifts from tasks data
  const uniqueShifts = useMemo(() => {
    const map = new Map();
    tasks.forEach(t => {
      if (t.shift) {
        map.set(t.shift.id || t.shift.name, t.shift);
      }
    });
    return Array.from(map.values());
  }, [tasks]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      // 1. Text Search (Room name or Room code or Building name)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const roomName = (t.room?.name || '').toLowerCase();
        const roomCode = (t.room?.code || '').toLowerCase();
        const bName = (t.room?.building?.name || '').toLowerCase();
        if (!roomName.includes(q) && !roomCode.includes(q) && !bName.includes(q)) {
          return false;
        }
      }

      // 2. Building Filter
      if (filterBuilding !== 'all') {
        const bId = t.room?.building?.id || t.room?.building?.name;
        if (bId !== filterBuilding) {
          return false;
        }
      }

      // 3. Shift Filter
      if (filterShift !== 'all') {
        const sId = t.shift?.id || t.shift?.name;
        if (sId !== filterShift) {
          return false;
        }
      }

      // 4. Status Filter
      if (filterStatus !== 'all') {
        if (t.status !== filterStatus) {
          return false;
        }
      }

      // 5. Frequency Filter (Harian, Mingguan, Bulanan)
      if (filterFrequency !== 'all') {
        const rawF = (t.frekuensi || t.frequency || t.schedule?.frekuensi || 'harian').toLowerCase();
        let normF = 'harian';
        if (rawF === 'mingguan' || rawF === 'weekly') normF = 'mingguan';
        if (rawF === 'bulanan' || rawF === 'monthly') normF = 'bulanan';
        if (normF !== filterFrequency) {
          return false;
        }
      }

      return true;
    });
  }, [tasks, searchQuery, filterBuilding, filterShift, filterStatus, filterFrequency]);

  // Status Summary Counts
  const statusCounts = useMemo(() => {
    const getTaskNormFreq = (t) => {
      const rawF = (t.frekuensi || t.frequency || t.schedule?.frekuensi || 'harian').toLowerCase();
      if (rawF === 'mingguan' || rawF === 'weekly') return 'mingguan';
      if (rawF === 'bulanan' || rawF === 'monthly') return 'bulanan';
      return 'harian';
    };

    return {
      all: tasks.length,
      pending: tasks.filter(t => t.status === 'pending').length,
      in_progress: tasks.filter(t => t.status === 'in_progress').length,
      waiting_verification: tasks.filter(t => t.status === 'waiting_verification').length,
      completed: tasks.filter(t => t.status === 'completed').length,
      overdue: tasks.filter(t => t.status === 'overdue').length,
      rejected: tasks.filter(t => t.status === 'rejected').length,
      harian: tasks.filter(t => getTaskNormFreq(t) === 'harian').length,
      mingguan: tasks.filter(t => getTaskNormFreq(t) === 'mingguan').length,
      bulanan: tasks.filter(t => getTaskNormFreq(t) === 'bulanan').length,
    };
  }, [tasks]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterBuilding('all');
    setFilterShift('all');
    setFilterStatus('all');
    setFilterFrequency('all');
  };

  const currentUser = api.getUser();

  const renderStatusBadge = (t) => {
    const isMyTask = t.cs_user_id && currentUser?.id && t.cs_user_id === currentUser.id;
    const workerName = t.cs_name || 'Rekan CS';

    if (t.status === 'completed') {
      return (
        <span className="status-badge status-completed">
          Selesai {isMyTask ? '(Saya)' : `(oleh ${workerName})`}
        </span>
      );
    }
    if (t.status === 'in_progress') {
      return (
        <span className="status-badge status-in_progress">
          Sedang Dikerjakan {isMyTask ? '(Saya)' : `(oleh ${workerName})`}
        </span>
      );
    }
    if (t.status === 'waiting_verification') {
      return (
        <span className="status-badge status-waiting_verification">
          Menunggu Verifikasi {isMyTask ? '(Saya)' : `(oleh ${workerName})`}
        </span>
      );
    }
    if (t.status === 'rejected') {
      return (
        <span className="status-badge status-rejected">
          Ditolak {isMyTask ? '(Revisi Saya)' : `(Revisi ${workerName})`}
        </span>
      );
    }
    if (t.status === 'overdue') {
      return <span className="status-badge status-overdue">Terlambat</span>;
    }
    return <span className="status-badge status-pending">Belum Dimulai</span>;
  };

  const renderActionColumn = (t, isMobile = false) => {
    const isMyTask = t.cs_user_id && currentUser?.id && t.cs_user_id === currentUser.id;
    const workerName = t.cs_name || 'Rekan CS';

    if (t.status === 'pending') {
      return (
        <button 
          className={`btn btn-primary ${isMobile ? '' : 'btn-sm'}`}
          onClick={() => handleScanQr(t)}
          style={{ 
            width: isMobile ? '100%' : 'auto', 
            fontWeight: 700, 
            fontSize: '0.82rem'
          }}
          title="Scan QR Code fisik di pintu ruangan untuk mulai pengerjaan"
        >
          Scan QR Ruangan
        </button>
      );
    }

    if (t.status === 'in_progress') {
      if (isMyTask) {
        return (
          <button 
            className={`btn btn-warning ${isMobile ? '' : 'btn-sm'}`}
            onClick={() => handleResumeTask(t)}
            style={{ width: isMobile ? '100%' : 'auto', color: 'white', fontWeight: 700, fontSize: '0.82rem' }}
            title="Lanjutkan pengisian form checklist yang sedang dikerjakan"
          >
            Lanjutkan Isi
          </button>
        );
      }
      return (
        <span style={{ 
          fontSize: '0.8rem', 
          color: 'var(--text-secondary)', 
          fontWeight: 600
        }}>
          Dikerjakan {workerName}
        </span>
      );
    }

    if (t.status === 'waiting_verification') {
      return (
        <span style={{ fontSize: '0.8rem', color: 'var(--warning)', fontWeight: 600 }}>
          Menunggu Supervisor
        </span>
      );
    }

    if (t.status === 'completed') {
      return (
        <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: 600 }}>
          Selesai
        </span>
      );
    }

    if (t.status === 'rejected') {
      if (isMyTask) {
        return (
          <button 
            className={`btn btn-warning ${isMobile ? '' : 'btn-sm'}`}
            onClick={() => handleScanQr(t)}
            style={{ width: isMobile ? '100%' : 'auto', color: 'white', fontWeight: 700, fontSize: '0.82rem' }}
            title="Scan QR Code ruangan untuk mengerjakan ulang revisi"
          >
            Scan QR &amp; Revisi
          </button>
        );
      }
      return (
        <span style={{ 
          fontSize: '0.8rem', 
          color: 'var(--danger)', 
          fontWeight: 600 
        }}>
          Revisi {workerName}
        </span>
      );
    }

    if (t.status === 'overdue') {
      return (
        <button 
          className={`btn btn-danger ${isMobile ? '' : 'btn-sm'}`}
          onClick={() => handleScanQr(t)}
          style={{ width: isMobile ? '100%' : 'auto', fontWeight: 700, fontSize: '0.82rem' }}
          title="Scan QR Code ruangan untuk mulai pengerjaan tugas yang terlambat"
        >
          Scan QR (Terlambat)
        </button>
      );
    }

    return null;
  };

  // Helper: Generates a mock PNG Blob using HTML5 Canvas
  const generateMockImage = (type, itemName) => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');

    if (type === 'barcode') {
      // Draw a mock QR Code / Barcode
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 400, 300);

      // Draw barcode lines
      ctx.fillStyle = '#000000';
      ctx.fillRect(40, 40, 320, 20); // Top bar
      
      // Draw QR square borders
      ctx.strokeRect(50, 80, 60, 60);
      ctx.fillRect(60, 90, 40, 40);
      
      ctx.strokeRect(290, 80, 60, 60);
      ctx.fillRect(300, 90, 40, 40);

      ctx.strokeRect(50, 200, 60, 60);
      ctx.fillRect(60, 210, 40, 40);

      // Draw some random barcode stripes in the middle
      for (let i = 130; i < 270; i += 10) {
        const width = Math.random() > 0.5 ? 4 : 8;
        ctx.fillRect(i, 90, width, 120);
      }

      ctx.fillStyle = '#000000';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CAMS-QR-ROOM-VERIFICATION`, 200, 250);
      ctx.fillText(itemName, 200, 270);
    } else {
      // Fill background
      ctx.fillStyle = '#064e3b'; // dark green
      ctx.fillRect(0, 0, 400, 300);

      // Draw borders
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 380, 280);

      // Add labels
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BUKTI FOTO AFTER (BERSIH)', 200, 80);

      ctx.font = '14px Outfit, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`Item: ${itemName}`, 200, 140);
      ctx.fillText(`Tanggal: ${new Date().toLocaleDateString('id-ID')}`, 200, 170);
      ctx.fillText(`CAMS Testing Frontend Mock`, 200, 220);
    }

    // Convert to Blob
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/png');
    });
  };

  const handleAutoGeneratePhotos = async () => {
    setError(null);
    try {
      const afterBlob1 = await generateMockImage('after', `${activeTask.room?.name || 'Ruangan'} - Tampak Keseluruhan`);
      setBarcodePhoto(afterBlob1);
      setBarcodePhotoName(`mock-barcode-${activeTask.id.substring(0,8)}.png`);
      setFotoAfterFiles([afterBlob1]);
      setFotoAfterPreviews([URL.createObjectURL(afterBlob1)]);
      setSuccessMsg('Bukti foto tampak keseluruhan ruangan berhasil di-generate secara otomatis! Siap diserahkan.');
    } catch (err) {
      setError('Gagal men-generate foto mock.');
    }
  };

  const handleFileChange = (itemId, type, file) => {
    if (!file) return;
    setChecklistResults({
      ...checklistResults,
      [itemId]: {
        ...checklistResults[itemId],
        [type === 'before' ? 'fotoBefore' : 'fotoAfter']: file,
        [type === 'before' ? 'fotoBeforeName' : 'fotoAfterName']: file.name,
      },
    });
  };

  const handleResultStatusChange = (itemId, status) => {
    setChecklistResults({
      ...checklistResults,
      [itemId]: {
        ...checklistResults[itemId],
        status
      }
    });
  };

  const handleResultNotesChange = (itemId, notes) => {
    setChecklistResults({
      ...checklistResults,
      [itemId]: {
        ...checklistResults[itemId],
        notes
      }
    });
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      // Foto After bersifat OPSIONAL (maksimal 1 foto)
      // Jika GPS belum siap saat tombol ditekan, coba ambil lokasi GPS terlebih dahulu
      let activeGps = gpsState;
      if (!activeGps.ready) {
        activeGps = await refreshGeolocation();
      }

      // Pastikan foto (jika ada) terkompresi di bawah 1MB
      const compressedPhoto = fotoAfterFiles[0]
        ? await compressImage(fotoAfterFiles[0], 1600, 1000 * 1024)
        : null;

      const formData = new FormData();
      formData.append('task_id', activeTask.id);
      if (submissionNotes) {
        formData.append('catatan_cs', submissionNotes);
      }

      if (activeGps.latitude !== null && activeGps.latitude !== undefined) {
        formData.append('latitude', activeGps.latitude);
      }
      if (activeGps.longitude !== null && activeGps.longitude !== undefined) {
        formData.append('longitude', activeGps.longitude);
      }
      if (activeGps.accuracy !== null && activeGps.accuracy !== undefined) {
        formData.append('gps_accuracy', activeGps.accuracy);
      }
      if (activeGps.capturedAt) {
        formData.append('gps_captured_at', activeGps.capturedAt);
      }

      checklistItems.forEach((item, index) => {
        const res = checklistResults[item.id] || {};
        formData.append(`results[${index}][checklist_item_id]`, item.id);
        formData.append(`results[${index}][is_done]`, res.status ? '1' : '0');
        if (res.notes) {
          formData.append(`results[${index}][catatan]`, res.notes);
        }
      });

      const photoFile = compressedPhoto || fotoAfterFiles[0];
      if (photoFile) {
        formData.append('foto_after_1', photoFile, `after-${activeTask.id.substring(0, 8)}.jpg`);
        formData.append('foto_after', photoFile, `after-${activeTask.id.substring(0, 8)}.jpg`);
      }

      const response = await api.post('/submissions', formData);
      if (response.success) {
        const activeId = activeTask.id;
        setTasks(prev => prev.map(t => (t.id === activeId ? { ...t, status: 'waiting_verification' } : t)));
        setSuccessMsg('Laporan kebersihan ruangan berhasil dikirim! Menunggu verifikasi dari Supervisor.');
        setActiveTask(null);
        setChecklistItems([]);
        setSubmissionNotes('');
        setFotoAfterFiles([null]);
        setFotoAfterPreviews([null]);
        fetchMyTasks(false);
      }
    } catch (err) {
      if (err.errors) {
        setError(Object.values(err.errors).flat().join(' '));
      } else {
        setError(err.message || 'Gagal mengirim laporan.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex-header">
        <div>
          <h1 style={{ fontSize: '1.75rem', margin: 0, fontWeight: 700 }}>Tugas Harian Saya</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
            Daftar ruangan yang perlu Anda bersihkan hari ini
          </p>
        </div>
        {!activeTask && (
          <button className="btn btn-secondary" onClick={fetchMyTasks} title="Muat ulang daftar tugas">
            ↻ Segarkan
          </button>
        )}
      </div>

      {/* FILTER BAR & QUICK STATUS TABS */}
      {!activeTask && (
        <div className="glass-panel" style={{ padding: '16px 20px', borderRadius: 'var(--radius-xl)', marginBottom: '20px' }}>
          
          {/* Quick Status & Frequency Filter Pills */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
            {/* Status Pills */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: '4px' }}>Status:</span>
              <button
                type="button"
                className={`btn btn-sm ${filterStatus === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterStatus('all')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Semua Status ({statusCounts.all})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filterStatus === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterStatus('pending')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Belum Dimulai ({statusCounts.pending})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filterStatus === 'in_progress' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterStatus('in_progress')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Sedang Dikerjakan ({statusCounts.in_progress})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filterStatus === 'waiting_verification' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterStatus('waiting_verification')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Menunggu Verifikasi ({statusCounts.waiting_verification})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filterStatus === 'completed' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterStatus('completed')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Selesai ({statusCounts.completed})
              </button>
              {statusCounts.overdue > 0 && (
                <button
                  type="button"
                  className={`btn btn-sm ${filterStatus === 'overdue' ? 'btn-danger' : 'btn-secondary'}`}
                  onClick={() => setFilterStatus('overdue')}
                  style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
                >
                  Terlambat ({statusCounts.overdue})
                </button>
              )}
              {statusCounts.rejected > 0 && (
                <button
                  type="button"
                  className={`btn btn-sm ${filterStatus === 'rejected' ? 'btn-warning' : 'btn-secondary'}`}
                  onClick={() => setFilterStatus('rejected')}
                  style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
                >
                  Ditolak ({statusCounts.rejected})
                </button>
              )}
            </div>

            {/* Frequency Filter Pills */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid rgba(14, 49, 146, 0.06)' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: '4px' }}>Frekuensi:</span>
              <button
                type="button"
                className={`btn btn-sm ${filterFrequency === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterFrequency('all')}
                style={{ fontWeight: 600, fontSize: '0.78rem', borderRadius: 'var(--radius-full)', padding: '4px 12px' }}
              >
                Semua Frekuensi ({statusCounts.all})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setFilterFrequency('harian')}
                style={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  borderRadius: 'var(--radius-full)',
                  padding: '4px 12px',
                  background: filterFrequency === 'harian' ? 'var(--primary)' : 'rgba(14, 49, 146, 0.08)',
                  color: filterFrequency === 'harian' ? '#ffffff' : 'var(--primary)',
                  border: '1px solid rgba(14, 49, 146, 0.25)'
                }}
              >
                🔵 Harian ({statusCounts.harian})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setFilterFrequency('mingguan')}
                style={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  borderRadius: 'var(--radius-full)',
                  padding: '4px 12px',
                  background: filterFrequency === 'mingguan' ? '#7c3aed' : 'rgba(124, 58, 237, 0.1)',
                  color: filterFrequency === 'mingguan' ? '#ffffff' : '#7c3aed',
                  border: '1px solid rgba(124, 58, 237, 0.3)'
                }}
              >
                🟣 Mingguan ({statusCounts.mingguan})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setFilterFrequency('bulanan')}
                style={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  borderRadius: 'var(--radius-full)',
                  padding: '4px 12px',
                  background: filterFrequency === 'bulanan' ? '#059669' : 'rgba(16, 185, 129, 0.1)',
                  color: filterFrequency === 'bulanan' ? '#ffffff' : '#059669',
                  border: '1px solid rgba(16, 185, 129, 0.3)'
                }}
              >
                🟢 Bulanan ({statusCounts.bulanan})
              </button>
            </div>
          </div>

          {/* Detailed Filters Grid */}
          <div className="tasks-filter-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
            
            {/* Search Input */}
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                Cari Ruangan / Kode
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ketik nama / kode ruangan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ fontSize: '0.88rem', paddingLeft: '32px' }}
                />
                <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Filter Gedung */}
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                Gedung
              </label>
              <select
                className="form-control"
                value={filterBuilding}
                onChange={(e) => setFilterBuilding(e.target.value)}
                style={{ fontSize: '0.88rem' }}
              >
                <option value="all">Semua Gedung</option>
                {uniqueBuildings.map(b => (
                  <option key={b.id || b.name} value={b.id || b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Shift */}
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                Shift Kerja
              </label>
              <select
                className="form-control"
                value={filterShift}
                onChange={(e) => setFilterShift(e.target.value)}
                style={{ fontSize: '0.88rem' }}
              >
                <option value="all">Semua Shift</option>
                {uniqueShifts.map(s => (
                  <option key={s.id || s.name} value={s.id || s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Button */}
            {(searchQuery || filterBuilding !== 'all' || filterShift !== 'all' || filterStatus !== 'all') && (
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleResetFilters}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '42px', width: '100%', justifyContent: 'center' }}
                  title="Reset semua filter"
                >
                  <RotateCcw size={14} /> Reset Filter
                </button>
              </div>
            )}

          </div>

          {/* Results Summary Info */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid rgba(14, 49, 146, 0.05)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <span>Menampilkan <strong>{filteredTasks.length}</strong> dari <strong>{tasks.length}</strong> tugas kebersihan</span>
            {(searchQuery || filterBuilding !== 'all' || filterShift !== 'all' || filterStatus !== 'all') && (
              <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Filter aktif diterapkan</span>
            )}
          </div>

        </div>
      )}

      {/* BANNER TUGAS TAMBAHAN */}
      {adhocCount > 0 && onOpenAdhocTasks && (
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.15), rgba(249, 115, 22, 0.15))',
            border: '2px solid rgba(234, 179, 8, 0.5)',
            padding: '16px 20px',
            borderRadius: 'var(--radius-xl)',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Zap size={26} color="#eab308" fill="#eab308" style={{ flexShrink: 0 }} />
            <div>
              <strong style={{ color: '#b45309', fontSize: '1rem', display: 'block' }}>
                Ada {adhocCount} Tugas Tambahan dari Supervisor!
              </strong>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Tugas ini bersifat darurat dan harus dikerjakan segera. Setelah selesai, Anda akan otomatis kembali ke tugas harian ini.
              </div>
            </div>
          </div>
          <button 
            className="btn btn-warning" 
            onClick={onOpenAdhocTasks} 
            style={{ color: '#fff', fontWeight: 700, minWidth: '200px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <Zap size={16} /> Kerjakan Tugas Tambahan
          </button>
        </div>
      )}



      {successMsg && (
        <div className="alert alert-success">
          <Check size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* ACTIVE TASK CHECKLIST SUBMISSION */}
      {activeTask && (() => {
        const completedChecklistCount = checklistItems.filter(item => checklistResults[item.id]?.status).length;
        const totalChecklistCount = checklistItems.length;
        const photosTakenCount = fotoAfterFiles[0] ? 1 : 0;
        const isAllPhotosTaken = photosTakenCount === 1;
        const isReadyToSubmit = gpsState.ready; // foto After opsional

        return (
          <div className="glass-panel" style={{ padding: '24px', borderRadius: 'var(--radius-xl)', marginBottom: '30px' }}>
            
            {/* STEP PROGRESS INDICATOR */}
            <div className="step-indicator">
              <div className="step-item">
                <div className={`step-num ${completedChecklistCount > 0 ? 'done' : 'active'}`}>
                  {completedChecklistCount === totalChecklistCount && totalChecklistCount > 0 ? <Check size={14} /> : '1'}
                </div>
                <div className={`step-label ${completedChecklistCount === totalChecklistCount ? 'done' : 'active'}`}>
                  1. Centang Checklist ({completedChecklistCount}/{totalChecklistCount})
                </div>
              </div>
              <div className={`step-divider ${completedChecklistCount === totalChecklistCount ? 'done' : ''}`}></div>
              <div className="step-item">
                <div className={`step-num ${isAllPhotosTaken ? 'done' : completedChecklistCount === totalChecklistCount ? 'active' : 'pending-step'}`}>
                  {isAllPhotosTaken ? <Check size={14} /> : '2'}
                </div>
                <div className={`step-label ${isAllPhotosTaken ? 'done' : completedChecklistCount === totalChecklistCount ? 'active' : ''}`}>
                  2. Foto Ruangan - Opsional ({photosTakenCount}/1)
                </div>
              </div>
              <div className={`step-divider ${isAllPhotosTaken ? 'done' : ''}`}></div>
              <div className="step-item">
                <div className={`step-num ${isReadyToSubmit ? 'active' : 'pending-step'}`}>
                  3
                </div>
                <div className={`step-label ${isReadyToSubmit ? 'active' : ''}`}>
                  3. Kirim Laporan
                </div>
              </div>
            </div>

            <div className="active-task-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <span className="status-badge status-in_progress" style={{ marginBottom: '6px' }}>Sedang Dikerjakan</span>
                <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>Laporan Ruang: {activeTask.room?.name || 'Ruangan'}</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '3px' }}>
                  Gedung: <strong>{activeTask.room?.building?.name}</strong> | Kode: <strong>{activeTask.room?.code}</strong> | Shift: <strong>{activeTask.shift?.name || 'Aktif'}</strong>
                </p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setActiveTask(null)} disabled={submitting}>
                Batal &amp; Kembali
              </button>
            </div>

            <form onSubmit={handleSubmitReport}>
              {/* STEP 1: ITEM CHECKLIST */}
              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--primary)' }}>
                    Langkah 1: Periksa &amp; Bersihkan Setiap Item
                  </h3>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: completedChecklistCount === totalChecklistCount ? 'var(--success)' : 'var(--text-muted)' }}>
                    {completedChecklistCount} dari {totalChecklistCount} Selesai
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {checklistItems.map((item, index) => {
                    const result = checklistResults[item.id] || {};
                    const isDone = Boolean(result.status);
                    return (
                      <div 
                        key={item.id} 
                        className="glass-card" 
                        style={{ 
                          padding: '16px 20px', 
                          margin: 0,
                          borderLeft: isDone ? '4px solid var(--success)' : '4px solid rgba(14, 49, 146, 0.2)',
                          background: isDone ? 'rgba(15, 118, 110, 0.02)' : 'white'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingBottom: '10px', borderBottom: '1px solid rgba(14, 49, 146, 0.06)' }}>
                          <div>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>ITEM #{index + 1}</span>
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>{item.name}</h4>
                            {item.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '2px 0 0' }}>SOP: {item.description}</p>}
                          </div>
                          
                          <div className="checklist-item-action">
                            {isDone ? (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => handleResultStatusChange(item.id, false)}
                                disabled={submitting}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                title="Klik untuk membatalkan status selesai"
                              >
                                <Check size={16} /> Selesai Dibersihkan
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => handleResultStatusChange(item.id, true)}
                                disabled={submitting}
                                style={{ 
                                  borderColor: 'var(--primary)', 
                                  color: 'var(--primary)',
                                  fontWeight: 700,
                                  padding: '8px 18px'
                                }}
                              >
                                Tandai Bersih
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="form-group" style={{ margin: '10px 0 0' }}>
                          <input 
                            type="text" 
                            className="form-control" 
                            value={result.notes || ''}
                            onChange={(e) => handleResultNotesChange(item.id, e.target.value)}
                            placeholder="Catatan kendala item jika ada (opsional)..."
                            disabled={submitting}
                            style={{ fontSize: '0.85rem', padding: '8px 12px' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* STEP 2: FOTO BUKTI KESELURUHAN RUANGAN (1 FOTO WIDE-ANGLE) */}
              <div style={{ marginBottom: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--primary)' }}>
                    Langkah 2: Foto Bukti Keseluruhan Ruangan (Opsional)
                  </h3>
                  <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    Foto bersifat opsional (maksimal 1 foto). Jika diambil, ambil tampak keseluruhan ruangan dari pintu atau sudut agar seluruh area kebersihan terlihat jelas.
                  </p>
                </div>

                {(() => {
                  const preview = fotoAfterPreviews[0];
                  const isTaken = Boolean(preview);

                  return (
                    <div className={`room-single-photo-box ${isTaken ? 'has-photo' : ''}`}>
                      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', background: isTaken ? 'rgba(15, 118, 110, 0.08)' : 'rgba(14, 49, 146, 0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.9rem', color: isTaken ? 'var(--success)' : 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <Camera size={16} /> Foto Bukti Ruangan (Tampak Keseluruhan)
                        </strong>
                        {isTaken ? (
                          <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Check size={14} /> Foto Siap
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.78rem' }}>
                            Opsional
                          </span>
                        )}
                      </div>

                      <div className="room-single-photo-preview">
                        {preview ? (
                          <img src={preview} alt="Foto Bukti Keseluruhan Ruangan" />
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', color: '#94a3b8', padding: '24px', textAlign: 'center' }}>
                            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Camera size={32} opacity={0.6} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#ffffff' }}>Belum Ada Foto Bukti</div>
                              <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '2px', maxWidth: '320px' }}>
                                Arahkan kamera ke seluruh sudut ruangan dari posisi pintu/sudut agar ruangan tampak menyeluruh
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div style={{ padding: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap', background: '#ffffff', borderTop: '1px solid var(--border-color)' }}>
                        <button
                          type="button"
                          className={isTaken ? "btn btn-secondary" : "btn btn-primary"}
                          disabled={submitting}
                          onClick={() => handleStartRoomCamera(0, 'after')}
                          style={{ flex: 1, minWidth: '160px', height: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 700 }}
                        >
                          <Camera size={18} /> {isTaken ? 'Ambil Ulang Foto' : 'Buka Kamera & Ambil Foto'}
                        </button>

                        {isTaken && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={submitting}
                            onClick={() => {
                              setFotoAfterFiles([null]);
                              setFotoAfterPreviews([null]);
                            }}
                            style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.3)', padding: '0 16px', height: '44px' }}
                          >
                            Hapus Foto
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* STEP 3: CATATAN TAMBAHAN */}
              <div className="form-group" style={{ marginBottom: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: '0.95rem' }}>Catatan Tambahan Pekerjaan (Opsional)</label>
                <textarea 
                  className="form-control" 
                  rows="2"
                  value={submissionNotes}
                  onChange={(e) => setSubmissionNotes(e.target.value)}
                  placeholder="Tulis kendala pengerjaan jika ada..."
                  disabled={submitting}
                />
              </div>

              {/* SUBMIT READINESS BAR */}
              <div className="submit-readiness">
                <div className={`readiness-item ${completedChecklistCount === totalChecklistCount && totalChecklistCount > 0 ? 'ready' : 'not-ready'}`}>
                  {completedChecklistCount === totalChecklistCount && totalChecklistCount > 0 ? <CheckCircle2 size={16} /> : <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'currentColor' }} />}
                  <span>Checklist: {completedChecklistCount}/{totalChecklistCount} item</span>
                </div>
                <div className={`readiness-item ${isAllPhotosTaken ? 'ready' : ''}`}>
                  {isAllPhotosTaken ? <CheckCircle2 size={16} /> : <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'currentColor', opacity: 0.4 }} />}
                  <span>Foto bukti (opsional): {photosTakenCount}/1</span>
                </div>
                <div
                  className={`readiness-item ${gpsState.ready ? 'ready' : 'not-ready'}`}
                  onClick={() => !gpsState.ready && refreshGeolocation()}
                  style={{ cursor: gpsState.ready ? 'default' : 'pointer' }}
                  title={gpsState.ready ? 'Lokasi GPS siap' : 'Klik untuk memuat ulang lokasi GPS'}
                >
                  {gpsState.ready ? <CheckCircle2 size={16} /> : <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'currentColor' }} />}
                  <span>Lokasi GPS: {gpsState.ready ? 'Tersedia' : (gpsState.error ? 'Klik untuk muat ulang GPS' : 'Memuat...')}</span>
                </div>
              </div>

              <button 
                type="submit" 
                className={`btn btn-primary ${isReadyToSubmit ? 'btn-submit-ready' : ''}`}
                style={{ width: '100%', height: '52px', fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                disabled={submitting}
              >
                {submitting ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                    <div className="spinner"></div>
                    <span>Mengirim Laporan... Jangan tutup halaman ini.</span>
                  </div>
                ) : (
                  <>
                    <Send size={18} />
                    <span>Kirim Laporan &amp; Selesaikan Tugas Ruangan</span>
                  </>
                )}
              </button>
            </form>
          </div>
        );
      })()}

      {/* MY TASKS LIST */}
      {!activeTask && (
        <div>
          {loading ? (
            <div className="loading-state">
              <div className="spinner" style={{ width: '36px', height: '36px' }}></div>
              <div className="loading-state-text">Memuat jadwal tugas kebersihan Anda...</div>
            </div>
          ) : (
            <>
              {/* Tampilan Desktop (Tabel Tugas) */}
              <div className="desktop-view">
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Ruangan &amp; Gedung</th>
                        <th>Target Jam Kerja</th>
                        <th>Status</th>
                        <th>Item Checklist</th>
                        <th className="col-hide-mobile">Petugas</th>
                        <th style={{ textAlign: 'center' }}>Aksi Pengerjaan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.map(t => (
                        <tr key={t.id} style={{ background: t.status === 'overdue' ? 'rgba(239, 68, 68, 0.03)' : 'transparent' }}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t.room?.name || 'Ruangan'}</span>
                              <span
                                style={{
                                  ...getFrequencyBadgeStyle(t),
                                  padding: '1px 7px',
                                  borderRadius: '10px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                }}
                              >
                                {getFrequencyLabel(t)}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Gedung: {t.room?.building?.name || '-'} • Kode: {t.room?.code}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem', fontWeight: 600 }}>
                              <Clock size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                              <span>
                                {t.target_jam_mulai && t.target_jam_selesai 
                                  ? `${t.target_jam_mulai} - ${t.target_jam_selesai} WIB` 
                                  : `Pukul ${t.due_datetime ? t.due_datetime.split('T')[1]?.substring(0, 5) : '-'}`}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                {t.shift?.name || 'Shift Normal'} {t.shift?.start_time ? `(${t.shift.start_time} - ${t.shift.end_time} WIB)` : ''}
                              </span>
                              {isCurrentTimeSlot(t.target_jam_mulai, t.target_jam_selesai) && (
                                <span style={{ fontSize: '0.68rem', background: '#22c55e', color: '#ffffff', fontWeight: 800, padding: '1px 5px', borderRadius: '4px' }}>
                                  SEKARANG
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            {renderStatusBadge(t)}
                          </td>
                          <td>
                            <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                              {t.items_count} Item SOP
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {(t.checklist_item_names || []).join(', ') || '-'}
                            </div>
                          </td>
                          <td className="col-hide-mobile">
                            <span style={{ fontSize: '0.85rem' }}>{t.cs?.name || 'Anda'}</span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {renderActionColumn(t, false)}
                          </td>
                        </tr>
                      ))}
                      {filteredTasks.length === 0 && (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '36px' }}>
                            <Search size={32} style={{ margin: '0 auto 8px auto', opacity: 0.5 }} />
                            <div>Tidak ada tugas kebersihan yang sesuai dengan filter pencarian.</div>
                            {(searchQuery || filterBuilding !== 'all' || filterShift !== 'all' || filterStatus !== 'all') && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={handleResetFilters}
                                style={{ marginTop: '10px' }}
                              >
                                Reset Filter
                              </button>
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tampilan Mobile (Kartu Tugas Ramah Layar Sentuh) */}
              <div className="mobile-view">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {filteredTasks.map(t => (
                    <div 
                      key={t.id} 
                      className={`task-card-mobile ${t.status === 'overdue' ? 'status-urgent' : t.status === 'completed' ? 'status-done' : ''}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div className="task-card-title" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span>{t.room?.name || 'Ruangan'}</span>
                            <span
                              style={{
                                ...getFrequencyBadgeStyle(t),
                                padding: '1px 6px',
                                borderRadius: '8px',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                              }}
                            >
                              {getFrequencyLabel(t)}
                            </span>
                            {t.items_count > 1 && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 600, background: 'rgba(14, 49, 146, 0.08)', color: 'var(--primary)', padding: '2px 6px', borderRadius: 'var(--radius-sm)' }}>
                                {t.items_count} Item
                              </span>
                            )}
                          </div>
                          <div className="task-card-sub">Gedung: {t.room?.building?.name || '-'} • Kode: {t.room?.code}</div>
                        </div>
                        <span className="status-badge status-in_progress" style={{ fontSize: '0.72rem', padding: '3px 8px' }}>
                          {t.shift?.name || 'Shift Normal'} {t.shift?.start_time ? `(${t.shift.start_time} - ${t.shift.end_time})` : ''}
                        </span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '8px 0', borderTop: '1px dashed var(--border-color)', borderBottom: '1px dashed var(--border-color)', flexWrap: 'wrap', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Clock size={14} style={{ color: 'var(--primary)' }} />
                          <span style={{ color: 'var(--text-secondary)' }}>Target Jam:</span>
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {t.target_jam_mulai && t.target_jam_selesai 
                              ? `${t.target_jam_mulai} - ${t.target_jam_selesai} WIB` 
                              : `Pukul ${t.due_datetime ? t.due_datetime.split('T')[1]?.substring(0, 5) : '-'}`}
                          </strong>
                        </div>
                        {isCurrentTimeSlot(t.target_jam_mulai, t.target_jam_selesai) && (
                          <span style={{ fontSize: '0.68rem', background: '#22c55e', color: '#ffffff', fontWeight: 800, padding: '2px 6px', borderRadius: '4px' }}>
                            SEKARANG
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '2px' }}>
                        <div>
                          {renderStatusBadge(t)}
                        </div>

                        <div style={{ flex: '1', display: 'flex', justifyContent: 'flex-end', minWidth: '160px' }}>
                          {renderActionColumn(t, true)}
                        </div>
                      </div>
                    </div>
                  ))}
                  {filteredTasks.length === 0 && (
                    <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <Search size={32} style={{ margin: '0 auto 8px auto', opacity: 0.5 }} />
                      <div>Tidak ada tugas kebersihan yang sesuai dengan filter pencarian.</div>
                      {(searchQuery || filterBuilding !== 'all' || filterShift !== 'all' || filterStatus !== 'all') && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleResetFilters}
                          style={{ marginTop: '10px' }}
                        >
                          Reset Filter
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ROOM CAMERA MODAL */}
      {showRoomCamera && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(7, 10, 19, 0.9)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999,
          padding: '20px',
          backdropFilter: 'blur(8px)'
        }}>
          <div className="glass-panel camera-modal-panel" style={{
            width: '100%',
            maxWidth: '500px',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            boxShadow: 'var(--shadow-lg), 0 0 30px rgba(16, 185, 129, 0.1)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ImageIcon size={22} style={{ color: 'var(--primary)' }} />
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Ambil Foto Realtime</h3>
              </div>
              <button 
                className="btn btn-secondary btn-sm" 
                onClick={handleCloseRoomCamera}
                style={{ padding: '4px 8px' }}
              >
                Tutup
              </button>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '16px', textAlign: 'center' }}>
                Posisikan kamera ke ruangan yang telah dibersihkan, lalu ketuk tombol "Ambil Foto".
              </p>

              {/* CAMERA PREVIEW */}
              <div style={{ 
                background: '#0a0e17', 
                border: '1px solid var(--border-color)', 
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                position: 'relative',
                aspectRatio: '4/3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <video 
                  id="room-video" 
                  autoPlay 
                  playsInline 
                  style={{ 
                    width: '100%', 
                    height: '100%',
                    objectFit: 'cover'
                  }}
                ></video>
                
                {/* Floating Overlay for GPS & Date/Time */}
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  background: 'rgba(0,0,0,0.6)',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.72rem',
                  color: 'white',
                  zIndex: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  lineHeight: '1.2'
                }}>
                  <div>GPS Aktif: {gpsState.ready ? `${gpsState.latitude?.toFixed(4)}, ${gpsState.longitude?.toFixed(4)}` : 'Mendapatkan GPS...'}</div>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '3px', marginTop: '2px', fontSize: '0.68rem', color: '#10b981', fontWeight: 600 }}>
                    Waktu: {liveTime}
                  </div>
                </div>
              </div>
            </div>

            <div className="camera-modal-actions" style={{ display: 'flex', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={() => handleCaptureRoomPhoto(roomCameraSlot.slotIndex, roomCameraSlot.mode)}
                style={{ width: '100%', height: '44px', fontWeight: 600 }}
              >
                Ambil Foto
              </button>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={handleCloseRoomCamera}
                style={{ minWidth: '100px', height: '44px' }}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCANNER MODAL CS (PORTAL) */}
      {showScanner && scanningTask && createPortal(
        <div className="modal-backdrop" onClick={handleCloseScanner}>
          <div 
            className="glass-panel" 
            onClick={(e) => e.stopPropagation()} 
            style={{ maxWidth: '520px', width: '92vw', padding: 0, overflow: 'hidden' }}
          >
            <div className="modal-header" style={{ padding: '18px 24px', margin: 0 }}>
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Wajib Scan di Lokasi Ruangan
                </span>
                <h2 className="modal-title" style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <QrCode className="text-primary" size={22} />
                  Scan QR: {scanningTask.room?.name || 'Ruangan'}
                </h2>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Arahkan kamera ke stiker QR di pintu ruang <strong>{scanningTask.room?.name}</strong> ({scanningTask.room?.code})
                </div>
              </div>
              <button 
                type="button" 
                className="modal-close-btn" 
                onClick={handleCloseScanner}
                title="Tutup Scanner"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '20px', textAlign: 'center' }}>
              {scannerError && (
                <div className="alert alert-danger" style={{ marginBottom: '16px', textAlign: 'left' }}>
                  <AlertTriangle size={18} />
                  <span style={{ fontSize: '0.85rem' }}>{scannerError}</span>
                </div>
              )}

              <div 
                id="cs-room-scanner" 
                style={{ 
                  width: '100%', 
                  maxWidth: '360px', 
                  margin: '0 auto', 
                  borderRadius: 'var(--radius-xl)', 
                  overflow: 'hidden',
                  border: '2px solid var(--primary)',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                }}
              ></div>

              <p style={{ margin: '14px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Pastikan Anda berdiri tepat di depan pintu ruangan dan QR Code terlihat jelas di kotak kamera.
              </p>
            </div>

            <div className="modal-footer" style={{ margin: 0, padding: '14px 24px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseScanner}
              >
                Batal
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}