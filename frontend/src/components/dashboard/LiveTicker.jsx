import { useState, useEffect, useRef } from 'react';
import { Radio, Zap, AlertTriangle, LogIn, LogOut, CreditCard, HeadphonesIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

let API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
if (API_URL && !API_URL.startsWith('http')) {
  API_URL = `https://${API_URL}`;
}
const WS_URL = API_URL.replace('http://', 'ws://').replace('https://', 'wss://');

const EVENT_ICONS = {
  transaction: CreditCard,
  login: LogIn,
  logout: LogOut,
  transaction_fail: AlertTriangle,
  support_ticket: HeadphonesIcon,
  plan_downgrade: AlertTriangle,
};
const EVENT_COLORS = {
  transaction: '#10b981',
  login: '#6366f1',
  logout: '#596579',
  transaction_fail: '#f43f5e',
  support_ticket: '#f59e0b',
  plan_downgrade: '#f43f5e',
};

export default function LiveTicker() {
  const [events, setEvents] = useState([]);
  const [connected, setConnected] = useState(false);
  const [active, setActive] = useState(false);
  const [streamError, setStreamError] = useState(null);
  const wsRef = useRef(null);
  const manualCloseRef = useRef(false);

  const connect = () => {
    manualCloseRef.current = true;
    if (wsRef.current) wsRef.current.close();
    manualCloseRef.current = false;
    setStreamError(null);

    let token = 'finsight-live';
    try {
      const stored = window.localStorage?.getItem('finsight_token');
      if (stored) token = stored;
    } catch {
      // Keep default token when storage is unavailable
    }

    const ws = new WebSocket(`${WS_URL}/stream?token=${encodeURIComponent(token)}`);
    ws.onopen = () => {
      setConnected(true);
      setStreamError(null);
    };
    ws.onclose = (evt) => {
      setConnected(false);
      setActive(false);
      if (manualCloseRef.current) return;
      if (evt?.code === 4001) {
        setStreamError('Live stream unauthorized: sign in or provide a valid session token.');
      } else if (evt?.code === 4002) {
        setStreamError('Too many active stream connections from this network.');
      } else if (evt?.code && evt.code !== 1000) {
        setStreamError('Live stream disconnected. Backend may be waking up — click Start Stream to retry.');
      }
    };
    ws.onerror = () => {
      setConnected(false);
      if (!manualCloseRef.current) {
        setStreamError('Unable to connect to live stream right now. Ensure the backend server is running.');
      }
    };
    ws.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data);
        setEvents(prev => [ev, ...prev].slice(0, 20));
      } catch {
        // Ignore malformed event payloads
      }
    };
    wsRef.current = ws;
    setActive(true);
  };

  const disconnect = () => {
    manualCloseRef.current = true;
    if (wsRef.current) wsRef.current.close(1000, 'User stopped stream');
    setActive(false);
    setConnected(false);
    setStreamError(null);
  };

  useEffect(() => () => {
    manualCloseRef.current = true;
    if (wsRef.current) wsRef.current.close(1000, 'Component unmounted');
  }, []);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ margin: 0 }}>
          <Radio size={20} style={{ color: connected ? '#047857' : '#596579' }} aria-hidden="true" /> Live Event Stream
          {connected && <span className="live-dot" />}
        </h2>
        <button className={active ? 'btn-outline' : 'btn-primary'} onClick={active ? disconnect : connect}
          style={{ fontSize: '0.8rem', padding: '0.4rem 1rem' }}>
          <Zap size={14} />{active ? 'Stop' : 'Start Stream'}
        </button>
      </div>

      {streamError && (
        <div
          role="alert"
          style={{
            marginBottom: '0.75rem',
            padding: '0.6rem 0.85rem',
            borderRadius: '8px',
            background: 'rgba(190,18,60,0.08)',
            border: '1px solid rgba(190,18,60,0.25)',
            color: '#9f1239',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          {streamError}
        </div>
      )}

      {!active && events.length === 0 && !streamError && (
        <p style={{ color: '#596579', fontSize: '0.85rem', textAlign: 'center', padding: '0.75rem' }}>
          Click "Start Stream" to simulate real-time fintech events
        </p>
      )}

      <div className="ticker-list">
        <AnimatePresence>
          {events.map((ev, i) => {
            const Icon = EVENT_ICONS[ev.event_type] || Zap;
            const color = EVENT_COLORS[ev.event_type] || '#596579';
            return (
              <motion.div key={ev.event_id + i} className="ticker-item"
                initial={{ opacity: 0, x: -20, height: 0 }}
                animate={{ opacity: 1, x: 0, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}>
                <div className="ticker-icon" style={{ background: `${color}15`, color }}>
                  <Icon size={14} />
                </div>
                <div className="ticker-body">
                  <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.82rem' }}>{ev.user_id}</span>
                  <span className="badge" style={{ background: `${color}12`, color, border: `1px solid ${color}25`, fontSize: '0.68rem' }}>
                    {ev.event_type.replace('_', ' ')}
                  </span>
                  {ev.amount && <span style={{ color: '#64748b', fontSize: '0.78rem' }}>₹{ev.amount.toFixed(2)}</span>}
                </div>
                {ev.churn_delta !== 0 && ev.churn_delta != null && (
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: ev.churn_delta > 0 ? '#f43f5e' : '#10b981' }}>
                    {ev.churn_delta > 0 ? '↑' : '↓'}{Math.abs(ev.churn_delta * 100).toFixed(1)}%
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
