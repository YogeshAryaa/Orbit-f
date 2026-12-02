import { useMemo, useState } from 'react';
import { MessageCircle, Search, Plus, Settings, LogOut, Users, RefreshCw } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { formatDistanceToNow } from 'date-fns';
import StatusBar from './StatusBar.jsx';
import OrbitControls from './OrbitControls.jsx';

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onRefresh,
  onSettings,
  loading,
  archived = false
}) {
  const [q, setQ] = useState('');
  const { user, logout } = useAuth();
  const { triggerPulse } = useTheme();

  const rows = useMemo(() => {
    return conversations.filter((c) => {
      const other = (c.members || []).find(
        (m) => String(m._id || m.id) !== String(user?._id || user?.id)
      );
      const matches = `${c.title || ''} ${other?.displayName || ''} ${other?.username || ''}`
        .toLowerCase()
        .includes(q.toLowerCase());
      const isArchived = (c.archivedBy || []).map(String).includes(String(user?._id || user?.id));
      return matches && (archived ? isArchived : true);
    });
  }, [conversations, q, user, archived]);

  const getOther = (c) => {
    if (c.type === 'group') return { displayName: c.title || 'Group' };
    return (
      (c.members || []).find(
        (m) => String(m._id || m.id) !== String(user?._id || user?.id)
      ) || {
        displayName: c.title || 'Saved Messages (You)',
        username: user?.username,
        avatarUrl: user?.avatarUrl
      }
    );
  };

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="brand-row flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500/15 via-slate-900/90 to-orange-500/15 border border-amber-400/25 shadow-sm">
            <svg
              className="w-5 h-5 text-amber-300/90"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="12" cy="12" r="2.2" className="fill-amber-300 stroke-none" />
              <circle cx="12" cy="12" r="8.5" strokeDasharray="1.5 2.5" className="opacity-40" />
              <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-35 12 12)" />
              <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(35 12 12)" className="opacity-75" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif italic font-medium text-[22px] tracking-tight text-white leading-none">
                Orbit
              </span>
              <span className="font-mono text-[9px] tracking-wider uppercase px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300">
                V2.4
              </span>
            </div>
            <small className="font-mono text-[9px] text-slate-400 block mt-0.5">spatial mesh active</small>
          </div>
        </div>
        <button
          className="icon-btn push-right"
          title="Refresh conversations"
          onClick={() => {
            triggerPulse();
            onRefresh?.();
          }}
        >
          <RefreshCw size={15} />
        </button>
      </div>

      {/* Mini Animated Orbital Radar Status Strip */}
      <div className="telemetry-strip">
        <div className="telemetry-radar">
          <span className="telemetry-outer-ring" />
          <span className="telemetry-inner-ring" />
          <span className="telemetry-core-dot" />
        </div>
        <div className="telemetry-info">
          <div className="telemetry-label">Active Telemetry</div>
          <div className="telemetry-status">4 Satellites • 0.4ms Mesh</div>
        </div>
        <OrbitControls compact />
      </div>

      {/* Search Input */}
      <div className="side-search">
        <Search size={16} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search orbits or crew…"
        />
      </div>

      {/* Action Buttons */}
      <div className="side-actions">
        <button
          className="primary-btn"
          onClick={() => {
            triggerPulse();
            onNewChat?.(false);
          }}
        >
          <Plus size={17} /> New chat
        </button>
        <button
          className="icon-btn"
          title="New group"
          onClick={() => {
            triggerPulse();
            onNewChat?.(true);
          }}
        >
          <Users size={17} />
        </button>
      </div>

      <StatusBar />

      {/* List Header */}
      <div className="list-label">
        <span>{archived ? 'ARCHIVED ORBITS' : 'ACTIVE CONVERSATIONS'}</span>
        <span>{rows.length}</span>
      </div>

      {/* Conversation List */}
      <div className="conversation-list">
        {loading ? (
          <div className="skeleton-list">
            {[1, 2, 3, 4].map((n) => (
              <div className="skeleton-row" key={n} />
            ))}
          </div>
        ) : rows.length ? (
          rows.map((c) => {
            const other = getOther(c);
            const id = String(c._id || c.id);
            const last = c.lastMessageAt
              ? formatDistanceToNow(new Date(c.lastMessageAt), { addSuffix: false })
              : 'New orbit';
            return (
              <button
                className={`conversation-item ${activeId === id ? 'active' : ''}`}
                key={id}
                onClick={() => {
                  triggerPulse();
                  onSelect(c);
                }}
              >
                <Avatar user={other} />
                <div className="conversation-copy">
                  <div className="conversation-title">
                    <b>{other.displayName || other.username || 'Orbit'}</b>
                    <time>{c.lastMessageAt ? last : ''}</time>
                  </div>
                  <div className="conversation-preview">
                    <span>
                      {c.type === 'group'
                        ? 'Group conversation'
                        : c.lastMessage?.text || 'Encrypted orbital wave'}
                    </span>
                    {c.unreadCount > 0 && (
                      <i className="unread-badge">
                        {c.unreadCount > 99 ? '99+' : c.unreadCount}
                      </i>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="empty-small">
            <MessageCircle size={22} />
            <b>No orbits locked</b>
            <span>Start a conversation or search by username.</span>
          </div>
        )}
      </div>

      {/* Bottom Profile Bar */}
      <div className="sidebar-bottom">
        <div className="profile-chip">
          <Avatar user={user} />
          <div className="profile-copy">
            <b>{user?.displayName || user?.username || 'Commander'}</b>
            <small>@{user?.username || 'orbit'}</small>
          </div>
          <button
            className="icon-btn"
            title="Settings"
            onClick={() => {
              triggerPulse();
              onSettings?.();
            }}
          >
            <Settings size={17} />
          </button>
        </div>
        <div className="bottom-actions">
          <button className="text-btn" onClick={() => logout(false)}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
