import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, Settings, X } from 'lucide-react';

interface SessionConflictModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReconnect: () => Promise<void>;
  onOpenSettings: () => void;
}

export const SessionConflictModal: React.FC<SessionConflictModalProps> = ({
  isOpen,
  onClose,
  onReconnect,
  onOpenSettings
}) => {
  const [isReconnecting, setIsReconnecting] = useState(false);

  if (!isOpen) return null;

  const handleReconnect = async () => {
    setIsReconnecting(true);
    try {
      await onReconnect();
      onClose();
    } finally {
      setIsReconnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-2xl bg-[#161518]/95 border border-white/[0.12] shadow-2xl p-6 text-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/[0.08] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold tracking-tight text-white">
              Account Active on Another Device
            </h3>
            <p className="text-xs text-white/60 mt-1 leading-relaxed">
              Your IPTV portal ended this session—most likely because another device (such as your Fire Stick) logged in with the same account.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 text-[11px] text-white/70 mb-5 leading-relaxed">
          To resume browsing and playback in STBX, clear the cached session and reconnect. (You can also do this anytime in <span className="text-white font-medium">Preferences → Stalker Portal</span> via <span className="text-white font-medium">Clear Cache</span> → <span className="text-white font-medium">Save &amp; Connect</span>.)
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-semibold text-white/85 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Portal Settings</span>
          </button>

          <button
            type="button"
            onClick={handleReconnect}
            disabled={isReconnecting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-xs font-semibold text-white shadow-md shadow-[var(--theme-accent)]/25 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isReconnecting ? 'animate-spin' : ''}`} />
            <span>{isReconnecting ? 'Reconnecting…' : 'Clear Cache & Reconnect'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
