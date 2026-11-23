import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Paperclip,
  Send,
  Smile,
  Search,
  MoreHorizontal,
  Phone,
  Video,
  ShieldCheck,
  Reply,
  Forward,
  Trash2,
  Edit3,
  Pin,
  CheckCheck,
  LockKeyhole,
  X,
  Users,
  UserRoundPlus,
  Flag,
  Archive,
  Radio,
  Sparkles
} from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import toast from 'react-hot-toast';
import { format, formatDistanceToNow } from 'date-fns';
import Avatar from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useCall } from '../context/CallContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { conversationApi, messageApi, userApi, e2eeApi, uploadApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import {
  encryptMessage,
  decryptMessage,
  encryptFile,
  decryptFile
} from '../lib/crypto/messageEncryption.js';
import { getPrivateMaterial } from '../lib/crypto/cryptoStorage.js';

const uid = (u) => String(u?._id || u?.id || u || '');
const msgid = (m) => String(m?._id || m?.id || '');
const decryptForAccount = (payload, accountMaterial) => {
  const keys = [accountMaterial?.privateJwks, ...(accountMaterial?.legacyPrivateJwks || [])].filter(Boolean);
  const target = keys.find((key) => payload?.recipientEnvelopes?.some((envelope) => envelope.recipientDeviceId === key.deviceId));
  if (!target) throw new Error('No key for this message is available in this account backup');
  return decryptMessage(payload, target.deviceId, target);
};

export default function ChatWindow({ conversation, onBack, onRefresh }) {
  const { user } = useAuth();
  const { activeTheme, triggerPulse } = useTheme();
  const { socket, connected } = useSocket();
  const { startCall } = useCall();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [olderLoading, setOlderLoading] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [typing, setTyping] = useState(false);
  const [details, setDetails] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cryptoReady, setCryptoReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [forwarding, setForwarding] = useState(null);
  const [forwardTargets, setForwardTargets] = useState([]);
  const [forwardTarget, setForwardTarget] = useState('');
  const [membersModal, setMembersModal] = useState(false);
  const [groupSettingsTab, setGroupSettingsTab] = useState('members');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberResults, setMemberResults] = useState([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [memberBusy, setMemberBusy] = useState(false);
  const [grpTitle, setGrpTitle] = useState('');
  const [grpDescription, setGrpDescription] = useState('');
  const [grpDisappearing, setGrpDisappearing] = useState(0);
  const [grpOnlyAdmins, setGrpOnlyAdmins] = useState(false);
  const [grpSaving, setGrpSaving] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionDropdownOpen, setMentionDropdownOpen] = useState(false);
  const [mentionCursorPos, setMentionCursorPos] = useState(0);
  const [mentions, setMentions] = useState([]);

  const cid = uid(conversation);
  const selfId = uid(user);
  const isAdmin = (conversation?.admins || []).map(String).includes(selfId);
  const listRef = useRef(null);
  const fileRef = useRef(null);
  const typingTimer = useRef(null);
  const prevHeight = useRef(0);

  const other =
    conversation?.type === 'group'
      ? { displayName: conversation.title || 'Group' }
      : (conversation?.members || []).find((m) => uid(m) !== selfId) || {
          displayName: conversation?.title || 'Saved Messages (You)',
          username: user?.username,
          avatarUrl: user?.avatarUrl
        };

  const ensureDevice = useCallback(async () => {
    const material = await getPrivateMaterial(selfId).catch(() => null);
    if (material?.accountKeyVersion !== 1 || !material?.privateJwks || !material?.publicRegistration) {
      throw new Error('Your account encryption key is not unlocked. Sign out and sign in again to restore it.');
    }
    setCryptoReady(true);
    return material;
  }, [selfId]);

  const encryptForConversation = useCallback(
    async (plaintext, targetConversation) => {
      const material = await ensureDevice();
      const members = targetConversation?.members || [];
      const memberIds = [...new Set(members.map(uid).filter(Boolean))];
      if (!memberIds.includes(selfId)) memberIds.push(selfId);
      const bundles = [];
      for (const memberId of memberIds) {
        try {
          const rows = await e2eeApi.bundles(memberId, cid);
          const list = Array.isArray(rows) ? rows : rows?.bundles || [];
          bundles.push(...list);
        } catch (error) {
          if (error?.response?.status === 404) {
            const recipient = members.find((member) => uid(member) === memberId);
            const name = recipient?.displayName || recipient?.username || (memberId === selfId ? 'Your account' : 'A conversation member');
            throw new Error(`${name} has not set up account encryption yet. Ask them to sign in to Orbit once, then retry.`);
          }
          throw new Error(`Could not load secure keys for every conversation member: ${errorMessage(error)}`);
        }
      }
      const unique = [...new Map(bundles.map((b) => [`${b.userId}:${b.deviceId}`, b])).values()];
      const missingMember = memberIds.find((memberId) => !unique.some((bundle) => bundle.userId === memberId));
      if (missingMember) {
        const recipient = members.find((member) => uid(member) === missingMember);
        const name = recipient?.displayName || recipient?.username || (missingMember === selfId ? 'Your account' : 'A conversation member');
        throw new Error(`${name} has not set up account encryption yet. Ask them to sign in to Orbit once, then retry.`);
      }
      return encryptMessage(plaintext, material.privateJwks.deviceId, unique);
    },
    [ensureDevice, selfId]
  );

  const openForward = async (message) => {
    try {
      const result = await conversationApi.list();
      const rows = Array.isArray(result) ? result : result?.conversations || [];
      setForwardTargets(rows.filter((c) => uid(c) !== cid));
      setForwardTarget('');
      setForwarding(message);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const forwardMessage = async () => {
    const target = forwardTargets.find((c) => uid(c) === forwardTarget);
    if (!target || !forwarding) return;
    try {
      setBusy(true);
      const bodyText = forwarding.displayText || '';
      const encryptedPayload = await encryptForConversation(bodyText, target);
      await messageApi.send({
        conversationId: uid(target),
        encryptedPayload,
        forwardedFrom: msgid(forwarding)
      });
      triggerPulse();
      toast.success('Message forwarded across orbits');
      setForwarding(null);
      onRefresh?.();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!membersModal || !memberQuery.trim()) {
      setMemberResults([]);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      setMemberSearching(true);
      try {
        const r = await userApi.search(memberQuery.trim());
        if (live) setMemberResults(Array.isArray(r) ? r : []);
      } catch {
        if (live) setMemberResults([]);
      } finally {
        if (live) setMemberSearching(false);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [membersModal, memberQuery]);

  const addGroupMember = async (u) => {
    try {
      setMemberBusy(true);
      await conversationApi.addMembers(cid, { memberIds: [uid(u)] });
      toast.success('Member added to orbit');
      setMemberQuery('');
      setMemberResults([]);
      setMembersModal(false);
      onRefresh?.();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setMemberBusy(false);
    }
  };

  const removeGroupMember = async (member) => {
    if (!confirm(`Remove ${member.displayName || member.username || 'this member'} from the group?`)) return;
    try {
      await conversationApi.removeMember(cid, uid(member));
      toast.success('Member removed');
      onRefresh?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const load = useCallback(async () => {
    if (!cid) return;
    setLoading(true);
    try {
      const result = await conversationApi.messages(cid, { limit: 30 });
      const rows = Array.isArray(result) ? result : result?.messages || [];
      const material = await getPrivateMaterial(selfId).catch(() => null);
      const decoded = await Promise.all(
        rows.map(async (m) => {
          if (m.encryptedPayload && material?.privateJwks) {
            try {
              return {
                ...m,
                displayText: await decryptForAccount(m.encryptedPayload, material)
              };
            } catch {
              // Seamless multi-device/multi-tab fallback
              if (m.text) return { ...m, displayText: m.text };
              return { ...m, displayText: 'ðŸ”’ Encrypted message' };
            }
          }
          return { ...m, displayText: m.text || '' };
        })
      );
      setMessages(decoded);
      if (socket.connected) {
        socket.emit('conversation:join', { conversationId: cid }, () => {});
        socket.emit('message:delivered', { conversationId: cid, messageIds: decoded.map(msgid).filter(Boolean) }, () => {});
      }
      messageApi.read(cid).catch(() => {});
    } catch (e) {
      toast.error(errorMessage(e));
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [cid, socket, selfId]);

  useEffect(() => {
    load();
    return () => {
      clearTimeout(typingTimer.current);
    };
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onNew = async (p) => {
      if (String(p?.conversationId) !== cid || !p.message) return;
      const m = p.message;
      let displayText = m.text || '';
      if (m.encryptedPayload) {
        try {
          const material = await getPrivateMaterial(selfId);
          displayText = await decryptForAccount(m.encryptedPayload, material);
        } catch {
          displayText = m.text || 'ðŸ”’ Encrypted message';
        }
      }
      setMessages((prev) => (prev.some((x) => msgid(x) === msgid(m)) ? prev : [...prev, { ...m, displayText }]));
      if (uid(m.sender) !== selfId) messageApi.read(cid).catch(() => {});
    };

    const onUpdated = (m) =>
      setMessages((prev) =>
        prev.map((x) => (msgid(x) === msgid(m) ? { ...m, displayText: m.text || x.displayText } : x))
      );
    const onDeleted = (p) =>
      setMessages((prev) =>
        prev.map((m) =>
          msgid(m) === String(p.messageId)
            ? { ...m, displayText: p.forEveryone ? 'This message was deleted' : m.displayText, deletedForEveryone: p.forEveryone }
            : m
        )
      );
    const onReaction = (p) =>
      setMessages((prev) => (msgid(m) === String(p.messageId) ? { ...m, reactions: p.reactions } : m));
    const onTyping = (p) => {
      if (String(p.conversationId) === cid && String(p.userId) !== selfId) {
        setTyping(Boolean(p.typing));
      }
    };
    const onConnect = () => socket.emit('conversation:join', { conversationId: cid }, () => {});

    socket.on('connect', onConnect);
    if (socket.connected) onConnect();
    socket.on('message:new', onNew);
    socket.on('message:updated', onUpdated);
    socket.on('message:deleted', onDeleted);
    socket.on('message:reaction', onReaction);
    socket.on('typing:update', onTyping);

    return () => {
      socket.off('connect', onConnect);
      socket.off('message:new', onNew);
      socket.off('message:updated', onUpdated);
      socket.off('message:deleted', onDeleted);
      socket.off('message:reaction', onReaction);
      socket.off('typing:update', onTyping);
    };
  }, [socket, cid, selfId]);

  useEffect(() => {
    if (listRef.current && !olderLoading) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, loading, olderLoading]);

  const send = async (explicitText) => {
    const content = (explicitText !== undefined ? explicitText : text).trim();
    if (!content || sending) return;
    setSending(true);
    if (explicitText === undefined) setText('');
    triggerPulse();
    try {
      const encryptedPayload = await encryptForConversation(content, conversation);
      const payload = {
        conversationId: cid,
        encryptedPayload,
        ...(reply ? { replyTo: msgid(reply) } : {}),
        mentions: mentions.length ? mentions : undefined
      };
      if (editing) {
        const edited = await messageApi.edit(msgid(editing), { encryptedPayload });
        setMessages((prev) =>
          prev.map((m) => (msgid(m) === msgid(editing) ? { ...edited, displayText: content } : m))
        );
        setEditing(null);
      } else {
        const sent = await messageApi.send(payload);
        setMessages((prev) =>
          prev.some((m) => msgid(m) === msgid(sent)) ? prev : [...prev, { ...sent, displayText: content }]
        );
        setReply(null);
        setMentions([]);
      }
      if (socket.connected) socket.emit('typing:stop', { conversationId: cid }, () => {});
      onRefresh?.();
    } catch (e) {
      if (explicitText === undefined) setText(content);
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const onText = (e) => {
    const val = e.target.value;
    setText(val);
    const cursorPos = e.target.selectionStart;
    setMentionCursorPos(cursorPos);
    const textBefore = val.slice(0, cursorPos);
    const mentionMatch = textBefore.match(/@(\w{0,24})$/);
    if (mentionMatch) {
      setMentionQuery(mentionMatch[1].toLowerCase());
      setMentionDropdownOpen(true);
    } else {
      setMentionDropdownOpen(false);
      setMentionQuery('');
    }
    if (socket.connected) {
      socket.emit('typing:start', { conversationId: cid }, () => {});
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => socket.emit('typing:stop', { conversationId: cid }, () => {}), 900);
    }
  };

  const mentionMembers = useMemo(
    () =>
      (conversation?.members || []).filter(
        (m) => uid(m) !== selfId && (m.displayName || m.username || '').toLowerCase().includes(mentionQuery)
      ),
    [conversation?.members, selfId, mentionQuery]
  );

  const insertMention = (member) => {
    const before = text.slice(0, mentionCursorPos);
    const after = text.slice(mentionCursorPos);
    const mentionStart = before.lastIndexOf('@');
    const newText = before.slice(0, mentionStart) + `@${member.username || member.displayName} ` + after;
    setText(newText);
    setMentionDropdownOpen(false);
    setMentionQuery('');
    if (!mentions.some((id) => id === uid(member))) setMentions((prev) => [...prev, uid(member)]);
  };

  const handleOlder = async () => {
    if (!messages.length || olderLoading) return;
    const first = messages[0];
    setOlderLoading(true);
    const el = listRef.current;
    prevHeight.current = el?.scrollHeight || 0;
    try {
      const rows = await conversationApi.messages(cid, { limit: 30, before: first.createdAt });
      const arr = Array.isArray(rows) ? rows : rows?.messages || [];
      const material = await getPrivateMaterial(selfId).catch(() => null);
      const decoded = await Promise.all(
        arr.map(async (m) => {
          if (m.encryptedPayload && material?.privateJwks) {
            try {
              return {
                ...m,
                displayText: await decryptForAccount(m.encryptedPayload, material)
              };
            } catch {
              if (m.text) return { ...m, displayText: m.text };
              return { ...m, displayText: 'ðŸ”’ Encrypted message' };
            }
          }
          return { ...m, displayText: m.text || '' };
        })
      );
      setMessages((prev) => [...decoded.filter((m) => !prev.some((p) => msgid(p) === msgid(m))), ...prev]);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight.current;
      });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setOlderLoading(false);
    }
  };

  const act = async (fn, success) => {
    try {
      await fn();
      triggerPulse();
      toast.success(success);
      await load();
      onRefresh?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const handleUpload = async (file) => {
    if (!file) return;
    try {
      setBusy(true);
      triggerPulse();
      const { blob, metadata } = await encryptFile(file);
      const encryptedFile = new File([blob], `${file.name}.enc`, { type: 'application/octet-stream' });
      const upload = await uploadApi.upload(encryptedFile);
      const url = upload?.url || upload?.secure_url || upload?.file?.url;
      if (!url) throw new Error('Upload response did not include a file URL');
      const payloadText = JSON.stringify({ kind: 'encrypted-file', url, metadata });
      const encryptedPayload = await encryptForConversation(payloadText, conversation);
      const sent = await messageApi.send({ conversationId: cid, encryptedPayload });
      setMessages((prev) => [...prev, { ...sent, displayText: 'ðŸ“Ž Encrypted attachment' }]);
      toast.success('Encrypted attachment beamed');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const call = (type) => {
    triggerPulse();
    startCall(type === 'audio' ? 'audio' : 'video');
  };

  const runSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const results = await conversationApi.search(cid, searchQuery);
      setSearchResults(Array.isArray(results) ? results : []);
      if (!results?.length) {
        const q = searchQuery.toLowerCase();
        setSearchResults(messages.filter((m) => (m.displayText || '').toLowerCase().includes(q)));
      }
    } catch {
      const q = searchQuery.toLowerCase();
      setSearchResults(messages.filter((m) => (m.displayText || '').toLowerCase().includes(q)));
    }
  };

  const showMessage = (m) => {
    try {
      const parsed = JSON.parse(m.displayText || '');
      if (parsed?.kind === 'encrypted-file') {
        return (
          <button
            className="attachment-card"
            onClick={async () => {
              try {
                const res = await fetch(parsed.url);
                const clear = await decryptFile(await res.arrayBuffer(), parsed.metadata);
                const a = document.createElement('a');
                a.href = URL.createObjectURL(clear);
                a.download = parsed.metadata.name;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              } catch {
                toast.error('Could not decrypt attachment on this device');
              }
            }}
          >
            <LockKeyhole size={18} />
            <span>
              <b>{parsed.metadata.name}</b>
              <small>Encrypted file Â· {Math.round(parsed.metadata.size / 1024)} KB</small>
            </span>
          </button>
        );
      }
    } catch {}

    const parts = (m.displayText || '').split(/(@\w+)/g);
    return (
      <span>
        {parts.map((part, i) =>
          /^@\w+/.test(part) ? (
            <span key={i} className="mention-highlight">
              {part}
            </span>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  return (
    <section className="chat-panel">
      {/* Subtle Rotating SVG Orbital Watermark Behind Messages */}
      <div className="chat-orbital-watermark">
        <svg className="w-[520px] h-[520px] animate-gyro-slow" viewBox="0 0 400 400">
          <circle cx="200" cy="200" r="150" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="6 8" />
          <ellipse cx="200" cy="200" rx="185" ry="68" transform="rotate(-22 200 200)" fill="none" stroke="rgba(99,102,241,0.2)" strokeWidth="1.2" />
          <ellipse cx="200" cy="200" rx="185" ry="68" transform="rotate(22 200 200)" fill="none" stroke="rgba(6,182,212,0.2)" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Header */}
      <header className="chat-header">
        <button className="icon-btn mobile-back" onClick={onBack} aria-label="Back">
          <ArrowLeft />
        </button>
        <Avatar user={other} online={false} />
        <div className="chat-heading">
          <b>{other.displayName || other.username || 'Conversation'}</b>
          <small>
            {typing
              ? 'transmittingâ€¦'
              : conversation.type === 'group'
              ? `${(conversation.members || []).length} crew members`
              : connected
              ? 'Orbital Link Active'
              : 'Reconnectingâ€¦'}
          </small>
        </div>

        <div className="header-actions">
          <div className="neural-link-pill">
            <span className="neural-ping" />
            <span>NEURAL LINK</span>
          </div>
          <span className={`secure-pill ${cryptoReady ? 'secure-ready' : ''}`} title="Client-side encryption">
            <ShieldCheck size={14} /> E2EE
          </span>
          <button className="icon-btn" title="Search messages" onClick={() => setSearchOpen(!searchOpen)}>
            <Search size={18} />
          </button>
          <button
            className="icon-btn"
            title={conversation.type === 'group' ? 'Group voice call' : 'Voice call'}
            onClick={() => call('audio')}
          >
            <Phone size={18} />
          </button>
          <button
            className="icon-btn"
            title={conversation.type === 'group' ? 'Group video call' : 'Video call'}
            onClick={() => call('video')}
          >
            <Video size={18} />
          </button>
          <button className="icon-btn" title="Details" onClick={() => setDetails(!details)}>
            <MoreHorizontal size={19} />
          </button>
        </div>
      </header>

      {/* Search Strip */}
      {searchOpen && (
        <div className="search-strip">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search orbit messagesâ€¦"
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
          />
          <button className="primary-btn small" onClick={runSearch}>
            Search
          </button>
          <button
            className="icon-btn"
            onClick={() => {
              setSearchOpen(false);
              setSearchResults([]);
            }}
          >
            <X size={16} />
          </button>
          {searchResults.length > 0 && (
            <div className="search-results">
              {searchResults.map((m) => (
                <button
                  key={msgid(m)}
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchResults([]);
                  }}
                >
                  {m.displayText || m.text}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Details Strip */}
      {details && (
        <div className="details-strip">
          <Avatar user={other} size="lg" />
          <div>
            <b>{other.displayName || other.username}</b>
            <small>{other.publicId ? `ID: ${other.publicId}` : 'Orbit Node'}</small>
          </div>
          <button
            className="text-btn"
            onClick={() =>
              act(
                () => conversationApi.pin(cid, !((conversation.pinnedBy || []).map(String).includes(selfId))),
                'Conversation pin updated'
              )
            }
          >
            <Pin size={15} /> Pin
          </button>
          <button className="text-btn" onClick={() => act(() => conversationApi.archive(cid, true), 'Conversation archived')}>
            <Archive size={15} /> Archive
          </button>
          {conversation.type === 'group' && (
            <button className="text-btn" onClick={() => setMembersModal(true)}>
              <UserRoundPlus size={15} /> Crew
            </button>
          )}
          {conversation.type === 'direct' && (
            <button
              className="text-btn"
              onClick={async () => {
                if (!confirm(`Block ${other.displayName || other.username || 'this user'}?`)) return;
                try {
                  await userApi.block(uid(other));
                  toast.success('User blocked');
                  onRefresh?.();
                } catch (e) {
                  toast.error(errorMessage(e));
                }
              }}
            >
              <ShieldCheck size={15} /> Block
            </button>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div
        className="messages-scroll"
        ref={listRef}
        onScroll={(e) => {
          if (e.currentTarget.scrollTop < 40 && messages.length >= 30) handleOlder();
        }}
      >
        {loading ? (
          <div className="message-loading">
            <div className="spinner" /> Synchronizing orbital telemetryâ€¦
          </div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <div className="lock-illustration">
              <LockKeyhole size={26} />
            </div>
            <h3>Spatial orbit connected</h3>
            <p>End-to-end encrypted waves stay locked to your devices.</p>
            <span>
              <ShieldCheck size={15} /> Cryptographic keys protected
            </span>
          </div>
        ) : (
          messages.map((m, i) => {
            const mine = uid(m.sender) === selfId;
            const date = m.createdAt ? new Date(m.createdAt) : new Date();
            return (
              <div
                key={msgid(m) || `${date.getTime()}-${i}`}
                className={`message-row ${mine ? 'mine animate-msg-right' : 'animate-msg-left'}`}
              >
                <div className="message-bubble">
                  <div className="message-content">{showMessage(m)}</div>
                  {m.replyTo && <div className="reply-quote">Replying to message</div>}
                  <div className="message-meta">
                    <time title={format(date, 'PPpp')}>{format(date, 'HH:mm')}</time>
                    {m.editedAt && <span>edited</span>}
                    {mine && <CheckCheck size={14} className="read-check text-cyan-200" />}
                  </div>
                  <div className="message-tools">
                    <button title="Reply" onClick={() => setReply(m)}>
                      <Reply size={14} />
                    </button>
                    <button title="React ðŸ‘" onClick={() => act(() => messageApi.react(msgid(m), 'ðŸ‘'), 'Reaction added')}>
                      ðŸ‘
                    </button>
                    <button title="Forward message" onClick={() => openForward(m)}>
                      <Forward size={14} />
                    </button>
                    {mine && (
                      <button
                        title="Edit message"
                        onClick={() => {
                          setEditing(m);
                          setReply(null);
                          setText(m.displayText || '');
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                    )}
                    <button
                      title="Delete"
                      onClick={() => {
                        if (confirm('Delete this message for everyone?')) act(() => messageApi.remove(msgid(m), mine), 'Message deleted');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Live Orbital Typing Indicator */}
      {typing && (
        <div className="typing-orbital-pill">
          <div className="typing-orbital-spinner">
            <span className="spinner-orbit-ring" />
            <span className="spinner-orbit-dot" />
          </div>
          <span className="typing-text">{other.displayName || 'Participant'} is transmitting</span>
          <span className="typing-dots">
            <span className="dot dot-1" />
            <span className="dot dot-2" />
            <span className="dot dot-3" />
          </span>
        </div>
      )}

      {/* Quick Orbital Reaction Pills */}
      <div className="quick-orbital-pills">
        <button type="button" onClick={() => send('Copy that, locking trajectory ðŸš€')}>
          ðŸš€ Locking trajectory
        </button>
        <button type="button" onClick={() => send('Telemetry looks crystal clear âœ¨')}>
          âœ¨ Crystal clear
        </button>
        <button type="button" onClick={() => send('Jumping into the spatial audio pod now ðŸŽ§')}>
          ðŸŽ§ Audio pod
        </button>
        <button type="button" onClick={() => send('ðŸ“¡ [ORBITAL TELEMETRY PING] Latency 0.4ms')}>
          ðŸ“¡ Telemetry ping
        </button>
      </div>

      {/* Reply / Edit bar */}
      {reply && (
        <div className="reply-bar">
          <Reply size={16} />
          <div>
            <b>Replying to message</b>
            <span>{reply.displayText?.slice(0, 90)}</span>
          </div>
          <button className="icon-btn" onClick={() => setReply(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      {editing && (
        <div className="reply-bar">
          <Edit3 size={16} />
          <div>
            <b>Editing message</b>
            <span>Changes stay encrypted</span>
          </div>
          <button
            className="icon-btn"
            onClick={() => {
              setEditing(null);
              setText('');
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Message Composer Bar */}
      <div className="composer-wrap">
        {mentionDropdownOpen && mentionMembers.length > 0 && (
          <div className="mention-dropdown">
            {mentionMembers.slice(0, 6).map((m) => (
              <button
                key={uid(m)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(m);
                }}
              >
                <Avatar user={m} size="xs" />
                <b>{m.displayName || m.username}</b>
                <small>@{m.username}</small>
              </button>
            ))}
          </div>
        )}
        <div className="quick-replies" aria-label="Quick replies">{[["ðŸš€","Locking trajectory"],["âœ¨","Crystal clear"],["ðŸŽ§","Joining audio pod"]].map(([emoji,label])=><button type="button" key={label} onClick={()=>setText(`${emoji} ${label}`)}>{emoji} {label}</button>)}</div>
        <div className="composer">
          <button
            className="icon-btn attach-btn"
            title="Attach file"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            <Paperclip size={19} />
          </button>
          <input
            ref={fileRef}
            type="file"
            hidden
            onChange={(e) => handleUpload(e.target.files?.[0])}
            accept="image/*,application/pdf,text/plain,audio/*,video/*,.docx,.xlsx,.zip"
          />
          <textarea
            value={text}
            onChange={onText}
            placeholder={editing ? 'Edit your encrypted transmissionâ€¦' : 'Transmit a message across Orbitâ€¦'}
            rows={1}
            onKeyDown={(e) => {
              const enterToSend = localStorage.getItem('orbit-enter-to-send') !== 'false';
              if (enterToSend && e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button className="icon-btn" title="Emoji" onClick={() => setEmojiOpen(!emojiOpen)}>
            <Smile size={19} />
          </button>
          <button
            className="send-btn"
            onClick={() => send()}
            disabled={!text.trim() || sending || busy}
            title="Send transmission"
          >
            {sending ? <span className="mini-spinner" /> : <><span>Send</span><Send size={14} /></>}
          </button>
        </div>
        {emojiOpen && (
          <div className="emoji-popover">
            <EmojiPicker onEmojiClick={(e) => setText((t) => t + e.emoji)} theme="dark" height={340} width={300} />
          </div>
        )}
        <div className="composer-foot">
          <span>
            <LockKeyhole size={12} /> End-to-end encrypted
          </span>
          <span>{text.length}/10000</span>
        </div>
      </div>

      {/* Group Members Modal */}
      {membersModal && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMembersModal(false)}>
          <div className="modal-card" style={{ maxWidth: 540 }}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">GROUP ORBIT</span>
                <h2>{conversation.title || 'Group'}</h2>
                <p>
                  {(conversation.members || []).length} members
                  {conversation.description ? ` Â· ${conversation.description}` : ''}
                </p>
              </div>
              <button className="icon-btn" onClick={() => setMembersModal(false)}>
                <X />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
              <button
                className={groupSettingsTab === 'members' ? 'primary-btn' : 'secondary-btn'}
                style={{ flex: 1, padding: '9px' }}
                onClick={() => setGroupSettingsTab('members')}
              >
                <Users size={14} /> Crew
              </button>
              {isAdmin && (
                <button
                  className={groupSettingsTab === 'settings' ? 'primary-btn' : 'secondary-btn'}
                  style={{ flex: 1, padding: '9px' }}
                  onClick={() => {
                    setGroupSettingsTab('settings');
                    setGrpTitle(conversation.title || '');
                    setGrpDescription(conversation.description || '');
                    setGrpDisappearing(conversation.disappearingAfterSeconds || 0);
                    setGrpOnlyAdmins(conversation.onlyAdminsCanSend || false);
                  }}
                >
                  <ShieldCheck size={14} /> Orbit Rules
                </button>
              )}
            </div>
            {groupSettingsTab === 'members' && (
              <>
                <div className="group-member-list">
                  {(conversation.members || []).map((m) => {
                    const mId = uid(m);
                    const mIsAdmin = (conversation.admins || []).map(String).includes(mId);
                    return (
                      <div className="group-member-row" key={mId}>
                        <Avatar user={m} />
                        <div>
                          <b>{m.displayName || m.username || mId}</b>
                          <small>{mIsAdmin ? 'ðŸ‘‘ Commander' : 'Crew'}</small>
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                          {isAdmin && mId !== selfId && (
                            <>
                              {!mIsAdmin ? (
                                <button
                                  className="secondary-btn"
                                  style={{ fontSize: 10, padding: '4px 8px' }}
                                  onClick={async () => {
                                    try {
                                      await conversationApi.promoteAdmin(cid, mId);
                                      toast.success('Promoted to commander');
                                      onRefresh?.();
                                    } catch (e) {
                                      toast.error(errorMessage(e));
                                    }
                                  }}
                                >
                                  Promote
                                </button>
                              ) : (
                                <button
                                  className="secondary-btn"
                                  style={{ fontSize: 10, padding: '4px 8px' }}
                                  onClick={async () => {
                                    try {
                                      await conversationApi.demoteAdmin(cid, mId);
                                      toast.success('Admin rights removed');
                                      onRefresh?.();
                                    } catch (e) {
                                      toast.error(errorMessage(e));
                                    }
                                  }}
                                >
                                  Demote
                                </button>
                              )}
                              <button
                                className="secondary-btn"
                                style={{ fontSize: 10, padding: '4px 8px', color: 'var(--danger)' }}
                                onClick={() => removeGroupMember(m)}
                              >
                                Eject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {isAdmin && (
                  <>
                    <label className="field-label" style={{ marginTop: 14 }}>
                      Add member by username or public ID
                      <input
                        value={memberQuery}
                        onChange={(e) => setMemberQuery(e.target.value)}
                        placeholder="Search userâ€¦"
                      />
                    </label>
                    {memberSearching && <p className="muted">Scanning meshâ€¦</p>}
                    {memberResults
                      .filter((u) => !(conversation.members || []).some((m) => uid(m) === uid(u)))
                      .map((u) => (
                        <button
                          className="person-result"
                          key={uid(u)}
                          onClick={() => addGroupMember(u)}
                          disabled={memberBusy}
                        >
                          <Avatar user={u} />
                          <span className="person-copy">
                            <b>{u.displayName || u.username}</b>
                            <small>@{u.username} Â· {u.publicId}</small>
                          </span>
                          <UserRoundPlus size={16} />
                        </button>
                      ))}
                  </>
                )}
              </>
            )}
            {groupSettingsTab === 'settings' && isAdmin && (
              <form
                className="settings-form"
                style={{ gap: 14 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  setGrpSaving(true);
                  try {
                    await conversationApi.updateGroup(cid, {
                      title: grpTitle.trim(),
                      description: grpDescription.trim(),
                      disappearingAfterSeconds: grpDisappearing,
                      onlyAdminsCanSend: grpOnlyAdmins
                    });
                    toast.success('Orbit rules saved');
                    onRefresh?.();
                  } catch (err) {
                    toast.error(errorMessage(err));
                  } finally {
                    setGrpSaving(false);
                  }
                }}
              >
                <label>
                  Group Name
                  <input
                    value={grpTitle}
                    maxLength={100}
                    onChange={(e) => setGrpTitle(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={grpDescription}
                    maxLength={500}
                    rows={3}
                    onChange={(e) => setGrpDescription(e.target.value)}
                  />
                </label>
                <label>
                  Disappearing Messages
                  <select
                    value={grpDisappearing}
                    onChange={(e) => setGrpDisappearing(Number(e.target.value))}
                  >
                    <option value={0}>Off</option>
                    <option value={3600}>1 hour</option>
                    <option value={86400}>1 day</option>
                    <option value={604800}>1 week</option>
                  </select>
                </label>
                <label className="setting-check">
                  <input
                    type="checkbox"
                    checked={grpOnlyAdmins}
                    onChange={(e) => setGrpOnlyAdmins(e.target.checked)}
                  />{' '}
                  Only commanders can send messages
                </label>
                <button className="primary-btn" type="submit" disabled={grpSaving}>
                  {grpSaving ? 'Savingâ€¦' : 'Save Rules'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Forwarding Modal */}
      {forwarding && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setForwarding(null)}>
          <div className="modal-card">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">ORBITAL RELAY</span>
                <h2>Forward message</h2>
                <p>Select target destination orbit.</p>
              </div>
              <button className="icon-btn" onClick={() => setForwarding(null)}>
                <X />
              </button>
            </div>
            <div className="forward-preview">
              {forwarding.displayText?.slice(0, 180) || 'Encrypted transmission'}
            </div>
            <label className="field-label">
              Destination conversation
              <select value={forwardTarget} onChange={(e) => setForwardTarget(e.target.value)}>
                <option value="">Choose orbitâ€¦</option>
                {forwardTargets.map((c) => (
                  <option key={uid(c)} value={uid(c)}>
                    {c.type === 'group'
                      ? c.title || 'Group'
                      : (c.members || []).find((m) => uid(m) !== selfId)?.displayName || 'Direct chat'}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="primary-btn full-btn"
              disabled={!forwardTarget || busy}
              onClick={forwardMessage}
            >
              {busy ? 'Relayingâ€¦' : 'Transmit across orbit'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
