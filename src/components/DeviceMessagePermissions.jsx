import { useCallback, useEffect, useState } from 'react';
import { Laptop, Smartphone, Globe, ShieldCheck, Trash2, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { e2eeApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import { getDeviceId, getTabId, getPlatformInfo } from '../lib/deviceIdentity.js';

export default function DeviceMessagePermissions() {
  const [devices, setDevices] = useState([]);
  const [tabs, setTabs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const deviceId = getDeviceId();
  const tabId = getTabId();

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await e2eeApi.devices();
      const list = Array.isArray(rows) ? rows : rows?.devices || [];
      setDevices(list);
      setTabs(list.find((device) => device.deviceId === deviceId)?.tabs || []);
    } catch (error) {
      toast.error(`Could not load signed-in devices: ${errorMessage(error)}`);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    loadDevices();
    e2eeApi.syncTab({ deviceId, tabId, title: document.title || 'Orbit', status: 'active' })
      .then((rows) => Array.isArray(rows) && setTabs(rows))
      .catch(() => {});
  }, [deviceId, tabId, loadDevices]);

  const revoke = async (device) => {
    const name = device.deviceName || device.browser || 'this device';
    if (!window.confirm(`Sign out ${name}? It will need to sign in again to access this account.`)) return;
    setBusy(device.deviceId);
    try {
      await e2eeApi.revokeDevice(device.deviceId);
      toast.success(`${name} signed out`);
      await loadDevices();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const platform = getPlatformInfo();
  const Icon = platform.deviceType === 'mobile' ? Smartphone : platform.deviceType === 'desktop' ? Laptop : Globe;

  return (
    <div className="device-permissions-section">
      <div className="section-header-row">
        <div>
          <h3 className="subsection-title" style={{ marginTop: 0 }}>Signed-in devices</h3>
          <p className="muted">Messages use one encrypted account key, so every signed-in device can read your conversations.</p>
        </div>
        <button className="secondary-btn" onClick={loadDevices} disabled={loading}>Refresh</button>
      </div>

      <div className="device-card-list">
        {devices.map((device) => {
          const current = device.deviceId === deviceId;
          return (
            <article className={`device-perm-card ${current ? 'current-device' : ''}`} key={device.deviceId}>
              <div className="device-card-header">
                <div className="device-identity-group">
                  <div className="device-icon-wrap"><Icon size={19}/></div>
                  <div>
                    <div className="device-name-row">
                      <span className="device-name">{device.deviceName || `${device.browser || 'Browser'} on ${device.os || 'device'}`}</span>
                      {current && <span className="this-device-badge">This device</span>}
                    </div>
                    <div className="device-subtext">
                      <ShieldCheck size={13}/>
                      <span>{device.lastSeenAt ? `Active ${formatDistanceToNow(new Date(device.lastSeenAt), { addSuffix: true })}` : 'Signed in'}</span>
                    </div>
                  </div>
                </div>
                {!current && device.status !== 'revoked' && (
                  <button className="secondary-btn small-btn danger-hover" onClick={() => revoke(device)} disabled={busy === device.deviceId}>
                    <Trash2 size={13}/> Sign out
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {!devices.length && !loading && <p className="muted">No other signed-in devices.</p>}
      </div>

      <div className="tab-management-section">
        <h4 className="subsection-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Layers size={16}/> Browser tabs</h4>
        <p className="muted">Tabs share the signed-in account on this browser.</p>
        <div className="tabs-list">
          {tabs.length ? tabs.map((tab) => (
            <div className="tab-row" key={tab.tabId}>
              <div className="tab-info">
                <b>{tab.title || 'Orbit tab'}</b>
                {tab.tabId === tabId && <span className="this-device-badge">This tab</span>}
                <small>{tab.status || 'active'}</small>
              </div>
            </div>
          )) : <p className="muted">This browser tab is active.</p>}
        </div>
        <div className="crypto-isolation-note">
          <ShieldCheck size={16} className="note-icon"/>
          <div><b>Account-level encryption</b><p>Your account key backup is encrypted with your sign-in password. If you had encrypted chats before this update, sign in once on a browser that still has the old key, then sign in again on other browsers to sync that history key.</p></div>
        </div>
      </div>
    </div>
  );
}
