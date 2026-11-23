import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Shield,
  Smartphone,
  UserRound,
  Flag,
  LockKeyhole,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Palette,
  MessageSquare,
  KeyRound,
  Check,
  Radio,
  Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme, ORBITAL_THEMES } from '../context/ThemeContext.jsx';
import { userApi, moderationApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import DeviceMessagePermissions from '../components/DeviceMessagePermissions.jsx';
import OrbitControls from '../components/OrbitControls.jsx';

const id = (x) => String(x?._id || x?.id || x || '');

export default function SettingsPage() {
  const { user, reloadUser, logout } = useAuth();
  const { orbitalTheme, setOrbitalTheme, warpSpeed, toggleWarp, triggerPulse } = useTheme();

  const [tab, setTab] = useState('profile');
  const [profile, setProfile] = useState({
    displayName: user?.displayName || '',
    bio: user?.bio || '',
    statusMessage: user?.statusMessage || '',
    avatarUrl: user?.avatarUrl || ''
  });
  const [privacy, setPrivacy] = useState({
    lastSeen: user?.privacy?.lastSeen || 'everyone',
    profilePhoto: user?.privacy?.profilePhoto || 'everyone',
    readReceipts: user?.privacy?.readReceipts !== false,
    discoverableByPhone: user?.discoverableByPhone !== false
  });
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportStatus, setReportStatus] = useState('open');
  const [loading, setLoading] = useState(false);
  const [pushStatus, setPushStatus] = useState('');

  useEffect(() => {
    setProfile({
      displayName: user?.displayName || '',
      bio: user?.bio || '',
      statusMessage: user?.statusMessage || '',
      avatarUrl: user?.avatarUrl || ''
    });
    setPrivacy({
      lastSeen: user?.privacy?.lastSeen || 'everyone',
      profilePhoto: user?.privacy?.profilePhoto || 'everyone',
      readReceipts: user?.privacy?.readReceipts !== false,
      discoverableByPhone: user?.discoverableByPhone !== false
    });
  }, [user]);

  const loadReports = async (status = reportStatus) => {
    setLoading(true);
    try {
      const r = await moderationApi.reports(status);
      setReports(Array.isArray(r) ? r : []);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const loadBlocked = async () => {
    try {
      const r = await userApi.blocked();
      setBlockedUsers(Array.isArray(r) ? r : []);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  useEffect(() => {
    if (tab === 'moderation') loadReports();
    if (tab === 'privacy') loadBlocked();
  }, [tab]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    triggerPulse();
    try {
      const payload = { ...profile };
      if (!payload.avatarUrl) delete payload.avatarUrl;
      await userApi.update(payload);
      await reloadUser();
      toast.success('Profile updated');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const savePrivacy = async (e) => {
    e.preventDefault();
    setLoading(true);
    triggerPulse();
    try {
      await userApi.privacy(privacy);
      await reloadUser();
      toast.success('Privacy settings saved');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const enablePush = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Push notifications are not supported by this browser');
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
      if (!key) throw new Error('Set VITE_VAPID_PUBLIC_KEY in the frontend .env first');
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('Notification permission was not granted');
      }
      const decode = (s) => {
        const normalized = String(s).trim().replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1) {
          throw new Error('The notification server key is invalid. Check VITE_VAPID_PUBLIC_KEY in the frontend .env file.');
        }
        const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
        try {
          const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
          if (bytes.length !== 65) throw new Error('Expected a 65-byte public key');
          return bytes;
        } catch {
          throw new Error('The notification server key is invalid. Check VITE_VAPID_PUBLIC_KEY in the frontend .env file.');
        }
      };
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decode(key)
      });
      await userApi.savePush(sub.toJSON());
      setPushStatus('Enabled on this device');
      toast.success('Push notifications enabled');
    } catch (e) {
      setPushStatus(errorMessage(e));
      toast.error(errorMessage(e));
    }
  };

  const disablePush = async () => {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await userApi.deletePush({ endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setPushStatus('Disabled on this device');
      toast.success('Push notifications disabled');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const updateReport = async (r, status) => {
    try {
      await moderationApi.updateReport(id(r), status);
      await loadReports();
      toast.success('Report updated');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const tabs = [
    ['profile', 'Profile', UserRound],
    ['privacy', 'Privacy & Devices', Shield],
    ['theme', 'Cosmic Theme', Palette],
    ['devices', 'Linked Devices', Smartphone],
    ['notifications', 'Notifications', Bell],
    ['moderation', 'Moderation', Flag],
    ['security', 'Security', LockKeyhole]
  ];

  return (
    <main className="settings-page">
      <header className="settings-top">
        <Link to="/chat" className="icon-btn" aria-label="Back to chat">
          <ArrowLeft />
        </Link>
        <div>
          <span className="eyebrow">ORBIT ACCOUNT</span>
          <h1>Settings</h1>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <OrbitControls />
        </div>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              className={tab === key ? 'selected' : ''}
              onClick={() => {
                triggerPulse();
                setTab(key);
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
          <button onClick={() => logout(true)}>
            <LockKeyhole size={17} /> Sign out all devices
          </button>
        </nav>

        <section className="settings-content">
          {tab === 'profile' && (
            <>
              <h2>Profile</h2>
              <p className="muted">This information is visible across your orbit according to privacy controls.</p>
              <div className="settings-profile">
                <Avatar user={user} size="lg" />
                <div>
                  <b>{user?.displayName}</b>
                  <small>
                    @{user?.username} · {user?.publicId}
                  </small>
                </div>
              </div>
              <form className="settings-form" onSubmit={saveProfile}>
                <label>
                  Display name
                  <input
                    value={profile.displayName}
                    maxLength={60}
                    required
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  />
                </label>
                <label>
                  Avatar URL
                  <input
                    type="url"
                    value={profile.avatarUrl}
                    placeholder="https://…"
                    onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })}
                  />
                </label>
                <label>
                  Bio
                  <textarea
                    value={profile.bio}
                    maxLength={300}
                    rows={3}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  />
                </label>
                <label>
                  Status message
                  <input
                    value={profile.statusMessage}
                    maxLength={140}
                    onChange={(e) => setProfile({ ...profile, statusMessage: e.target.value })}
                  />
                </label>
                <button className="primary-btn" disabled={loading}>
                  {loading ? 'Saving…' : 'Save profile'}
                </button>
              </form>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h2>Privacy</h2>
              <p className="muted">
                Manage profile visibility, read receipts, and phone number discovery. Signed-in devices use the same account encryption key.
              </p>

              <form className="settings-form" onSubmit={savePrivacy} style={{ marginTop: '20px' }}>
                <label>
                  Who can see last seen
                  <select
                    value={privacy.lastSeen}
                    onChange={(e) => setPrivacy({ ...privacy, lastSeen: e.target.value })}
                  >
                    <option value="everyone">Everyone</option>
                    <option value="contacts">Contacts</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </label>
                <label>
                  Who can see profile photo
                  <select
                    value={privacy.profilePhoto}
                    onChange={(e) => setPrivacy({ ...privacy, profilePhoto: e.target.value })}
                  >
                    <option value="everyone">Everyone</option>
                    <option value="contacts">Contacts</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </label>
                <label className="setting-check">
                  <input
                    type="checkbox"
                    checked={privacy.readReceipts}
                    onChange={(e) => setPrivacy({ ...privacy, readReceipts: e.target.checked })}
                  />{' '}
                  Send read receipts
                </label>
                <label className="setting-check">
                  <input
                    type="checkbox"
                    checked={privacy.discoverableByPhone}
                    onChange={(e) => setPrivacy({ ...privacy, discoverableByPhone: e.target.checked })}
                  />{' '}
                  Allow discovery by phone number
                </label>
                <button className="primary-btn" disabled={loading}>
                  Save privacy settings
                </button>
              </form>

              <h3 className="subsection-title" style={{ marginTop: '28px' }}>
                Blocked users
              </h3>
              {blockedUsers.length ? (
                blockedUsers.map((b) => (
                  <article className="device-row" key={id(b)}>
                    <div>
                      <b>{b.displayName || b.username}</b>
                      <small>
                        @{b.username} · {b.publicId}
                      </small>
                    </div>
                    <button
                      className="secondary-btn"
                      onClick={async () => {
                        try {
                          await userApi.unblock(id(b));
                          await loadBlocked();
                          toast.success('User unblocked');
                        } catch (e) {
                          toast.error(errorMessage(e));
                        }
                      }}
                    >
                      Unblock
                    </button>
                  </article>
                ))
              ) : (
                <p className="muted">You have not blocked any users.</p>
              )}
            </>
          )}

          {tab === 'theme' && (
            <>
              <h2>Cosmic Orbital Theme</h2>
              <p className="muted">
                Customize your spatial chat interface with animated constellation palettes and velocity rates.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginTop: '20px' }}>
                {Object.values(ORBITAL_THEMES).map((t) => {
                  const isSelected = orbitalTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOrbitalTheme(t.id)}
                      className={`device-perm-card ${isSelected ? 'current-device' : ''}`}
                      style={{
                        padding: '16px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        border: isSelected ? '2px solid var(--accent)' : '1px solid var(--line)',
                        background: 'var(--panel2)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                        <span
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
                            background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`,
                            boxShadow: `0 0 12px ${t.primary}55`
                          }}
                        />
                        <b style={{ fontSize: '13px' }}>{t.label}</b>
                      </div>
                      <small style={{ color: 'var(--muted)', fontSize: '11px', display: 'block' }}>
                        Primary: {t.primary} · Glow: {t.secondary}
                      </small>
                    </button>
                  );
                })}
              </div>

              <div style={{ marginTop: '24px', padding: '16px', borderRadius: '14px', background: 'var(--panel2)', border: '1px solid var(--line)' }}>
                <b style={{ display: 'block', fontSize: '13px', marginBottom: '6px' }}>Orbital Velocity (Simulation Speed)</b>
                <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '14px' }}>
                  Accelerate the gravitational physics, orbiting message satellites, and gyro rings.
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={toggleWarp}
                >
                  <Radio size={16} /> Toggle Velocity: Current {warpSpeed > 1 ? '3.8x (Warp)' : '1.0x (Standard)'}
                </button>
              </div>
            </>
          )}

          {tab === 'devices' && (
            <>
              <DeviceMessagePermissions user={user} />
            </>
          )}

          {tab === 'notifications' && (
            <>
              <h2>Push notifications</h2>
              <p className="muted">
                Push notifications are sent by the backend and do not include message plaintext.
              </p>
              <div className="settings-actions">
                <button className="primary-btn" onClick={enablePush}>
                  <Bell size={16} /> Enable on this device
                </button>
                <button className="secondary-btn" onClick={disablePush}>
                  Disable on this device
                </button>
              </div>
              {pushStatus && <p className="muted">{pushStatus}</p>}
            </>
          )}

          {tab === 'moderation' && (
            <>
              <h2>Report moderation</h2>
              <p className="muted">
                This panel is available only to IDs configured in the backend MODERATOR_IDS setting.
              </p>
              <div className="moderation-filter">
                <select
                  value={reportStatus}
                  onChange={(e) => {
                    setReportStatus(e.target.value);
                    loadReports(e.target.value);
                  }}
                >
                  <option value="open">Open</option>
                  <option value="reviewing">Reviewing</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
                <button className="secondary-btn" onClick={() => loadReports()}>
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>
              {loading ? (
                <p>Loading reports…</p>
              ) : reports.length ? (
                reports.map((r) => (
                  <article className="report-row" key={id(r)}>
                    <div>
                      <b>{r.target?.username || 'Reported user'}</b>
                      <small>
                        Reported by @{r.reporter?.username || 'unknown'} · {new Date(r.createdAt).toLocaleString()}
                      </small>
                      <p>{r.reason || 'No reason supplied'}</p>
                      <small>Status: {r.status}</small>
                    </div>
                    <div className="report-actions">
                      <button className="secondary-btn" onClick={() => updateReport(r, 'reviewing')}>
                        Review
                      </button>
                      <button className="secondary-btn" onClick={() => updateReport(r, 'resolved')}>
                        Resolve
                      </button>
                      <button className="secondary-btn" onClick={() => updateReport(r, 'dismissed')}>
                        Dismiss
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <p className="empty-state">No reports for this status.</p>
              )}
            </>
          )}

          {tab === 'security' && (
            <>
              <h2>Security overview</h2>
              <div className="security-row">
                <CheckCircle2 />
                <div>
                  <b>Server session revocation</b>
                  <small>JWT sessions are checked against the backend session store.</small>
                </div>
              </div>
              <div className="security-row">
                <CheckCircle2 />
                <div>
                  <b>Account-level end-to-end encryption</b>
                  <small>
                    Messages are encrypted on your device and encrypted again for each participant account. The server stores ciphertext.
                  </small>
                </div>
              </div>
              <div className="security-row">
                <Shield />
                <div>
                  <b>Encrypted account key backup</b>
                  <small>
                    The backup is protected with your sign-in password. Keep a signed-in browser when resetting your password; a reset on a new browser cannot restore old message keys.
                  </small>
                </div>
              </div>
              <button className="secondary-btn" onClick={() => logout(false)}>
                Sign out this session
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
