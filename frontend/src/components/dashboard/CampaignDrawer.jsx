import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Mail, Bell, MessageCircle, BookmarkCheck, Trash2 } from 'lucide-react';
import { formatCurrency, formatFeatureName } from '../../utils/formatters';

const QUEUE_KEY = 'finsight_campaign_queue';

export function loadCampaignQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCampaignQueue(items) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function buildTemplate(payload, channel) {
  const title = payload?.title || 'Targeted Retention Nudge';
  const audience = payload?.audience || 'Priority Segment';
  const driver = formatFeatureName(payload?.driver || 'recent activity');
  const offer = payload?.action || 'a tailored cashback / zero-fee perk';

  if (channel === 'whatsapp') {
    return `Hi${payload?.userId ? ` ${payload.userId}` : ''}, we noticed a change in your ${driver.toLowerCase()}. To help you get more value from FinSight Pay, we've unlocked ${offer} — valid for 7 days. Reply YES to activate!`;
  }
  if (channel === 'push') {
    return `${title} — Unlock ${offer} this week and keep your streak going.`;
  }
  return `Subject: ${title}\nAudience: ${audience}\n\nHi${payload?.userId ? ` ${payload.userId}` : ' there'},\n\nWe noticed your ${driver.toLowerCase()} has shifted recently. To make sure you're getting the most value, we've unlocked ${offer} specifically for your account.\n\nActivate it inside the app within the next 7 days.\n\n— Retention Team`;
}

export default function CampaignDrawer({ isOpen, payload, onClose, onQueueChange }) {
  const [channel, setChannel] = useState('email');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [queue, setQueue] = useState(() => loadCampaignQueue());

  useEffect(() => {
    if (payload) {
      setMessage(buildTemplate(payload, channel));
      setCopied(false);
      setSavedNotice(false);
    }
  }, [payload, channel]);

  useEffect(() => {
    if (!isOpen) return;
    setQueue(loadCampaignQueue());
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSave = () => {
    const entry = {
      id: `${Date.now()}`,
      title: payload?.title || 'Retention Campaign',
      audience: payload?.audience || 'Priority Segment',
      userId: payload?.userId || null,
      channel,
      estImpact: payload?.estImpact || null,
      message,
      savedAt: new Date().toISOString(),
    };
    const next = [entry, ...queue].slice(0, 20);
    setQueue(next);
    saveCampaignQueue(next);
    setSavedNotice(true);
    if (onQueueChange) onQueueChange(next.length);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleRemove = (id) => {
    const next = queue.filter((item) => item.id !== id);
    setQueue(next);
    saveCampaignQueue(next);
    if (onQueueChange) onQueueChange(next.length);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Campaign Drawer"
            role="complementary"
            style={{
              width: '100%',
              maxWidth: '460px',
              height: '100vh',
              background: '#ffffff',
              boxShadow: '-12px 0 40px rgba(15, 23, 42, 0.16)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#4f46e5' }}>Campaign Studio</div>
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                  {payload?.title || 'Draft Retention Nudge'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close campaign drawer"
                style={{ background: '#e2e8f0', border: 'none', borderRadius: '8px', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#334155' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.15rem 1.25rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Context summary */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(79,70,229,0.08)', color: '#4338ca', padding: '0.25rem 0.6rem', borderRadius: '999px' }}>
                  Audience: {payload?.audience || 'Priority Segment'}
                </span>
                {payload?.userId && (
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(15,23,42,0.07)', color: '#0f172a', padding: '0.25rem 0.6rem', borderRadius: '999px' }}>
                    Account: {payload.userId}
                  </span>
                )}
                {payload?.estImpact && (
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(5,150,105,0.1)', color: '#059669', padding: '0.25rem 0.6rem', borderRadius: '999px' }}>
                    {typeof payload.estImpact === 'number' ? `Value at risk: ${formatCurrency(payload.estImpact)}` : payload.estImpact}
                  </span>
                )}
              </div>

              {/* Channel Switcher */}
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '0.45rem' }}>Channel</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                  {[
                    { id: 'email', label: 'Email', icon: Mail },
                    { id: 'push', label: 'Push', icon: Bell },
                    { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
                  ].map(({ id, label, icon: Icon }) => {
                    const active = channel === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setChannel(id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          padding: '0.5rem',
                          borderRadius: '9px',
                          border: active ? '1.5px solid #4f46e5' : '1px solid #e2e8f0',
                          background: active ? 'rgba(79,70,229,0.08)' : '#f8fafc',
                          color: active ? '#4338ca' : '#475569',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Icon size={14} /> {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message editor */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label htmlFor="campaign-message-box" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                    Message Template
                  </label>
                  <button
                    type="button"
                    onClick={handleCopy}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: copied ? '#059669' : '#4f46e5',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy text</>}
                  </button>
                </div>
                <textarea
                  id="campaign-message-box"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={7}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#0f172a',
                    fontSize: '0.8rem',
                    lineHeight: 1.5,
                    fontFamily: 'inherit',
                    resize: 'vertical',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={handleSave}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    padding: '0.68rem 1rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: savedNotice ? '#059669' : '#4f46e5',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <BookmarkCheck size={15} />
                  {savedNotice ? 'Saved to Queue' : 'Save to Campaign Queue'}
                </button>
              </div>

              {/* Saved Queue */}
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.9rem' }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.55rem' }}>
                  Saved Campaigns ({queue.length})
                </div>
                {queue.length === 0 ? (
                  <div style={{ fontSize: '0.75rem', color: '#64748b', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '9px', padding: '0.75rem' }}>
                    No campaigns queued yet. Save a draft above to track outreach.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {queue.map((item) => (
                      <div key={item.id} style={{ padding: '0.65rem 0.75rem', borderRadius: '9px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.title}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                            {item.channel.toUpperCase()} · {item.audience}
                            {item.userId ? ` · ${item.userId}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Remove ${item.title}`}
                          style={{ background: 'transparent', border: 'none', color: '#596579', cursor: 'pointer', padding: '0.15rem' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
