import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

const CHUNK_RELOAD_KEY = 'cams_chunk_reload_at';

function isChunkLoadError(error) {
  const msg = String(error?.message || error || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Loading chunk') ||
    msg.includes('ChunkLoadError')
  );
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);

    if (isChunkLoadError(error)) {
      const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
      const now = Date.now();
      if (now - lastReload > 10000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.hasError) {
      const title = this.state.isChunkError
        ? 'Versi Terbaru Tersedia'
        : 'Terjadi Kendala Tampilan';
      const desc = this.state.isChunkError
        ? 'Aplikasi baru saja diperbarui. Muat ulang halaman untuk membuka versi terbaru.'
        : 'Halaman ini mengalami kendala saat memuat data. Silakan muat ulang halaman.';

      return (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '400px',
          padding: '24px'
        }}>
          <div className="glass-panel" style={{
            maxWidth: '500px',
            width: '100%',
            padding: '32px',
            borderRadius: 'var(--radius-xl)',
            textAlign: 'center',
            background: '#ffffff',
            boxShadow: 'var(--shadow-lg)'
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: this.state.isChunkError ? 'rgba(14, 49, 146, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              color: this.state.isChunkError ? 'var(--primary)' : 'var(--danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              {this.state.isChunkError ? <RefreshCw size={28} /> : <AlertTriangle size={28} />}
            </div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: 800 }}>{title}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0 0 20px 0', lineHeight: 1.5 }}>
              {desc}
            </p>
            <button
              className="btn btn-primary"
              onClick={() => {
                sessionStorage.removeItem(CHUNK_RELOAD_KEY);
                this.setState({ hasError: false, error: null, isChunkError: false });
                window.location.reload();
              }}
              style={{ padding: '10px 24px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <RefreshCw size={16} /> Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
