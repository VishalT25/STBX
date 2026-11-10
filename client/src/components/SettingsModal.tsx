import React, { useState } from 'react';
import { PortalProfile, ConnectionDiagnostic } from '../types';
import { StalkerApi } from '../services/api';
import {
  X,
  Plus,
  Trash2,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Wifi,
  Server,
  Shield,
  Layers,
  Cpu
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: PortalProfile[];
  activeProfile: PortalProfile;
  onSaveProfile: (profile: PortalProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onSwitchProfile: (profile: PortalProfile) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  profiles,
  activeProfile,
  onSaveProfile,
  onDeleteProfile,
  onSwitchProfile
}) => {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(activeProfile.id);
  const [formName, setFormName] = useState<string>(activeProfile.name);
  const [formUrl, setFormUrl] = useState<string>(activeProfile.portalUrl);
  const [formMac, setFormMac] = useState<string>(activeProfile.macAddress);

  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [diagnostic, setDiagnostic] = useState<ConnectionDiagnostic | null>(null);

  if (!isOpen) return null;

  // Handle Profile Selection
  const handleSelectProfile = (p: PortalProfile) => {
    setSelectedProfileId(p.id);
    setFormName(p.name);
    setFormUrl(p.portalUrl);
    setFormMac(p.macAddress);
    setDiagnostic(null);
  };

  // Generate standard Infomir MAG MAC (00:1A:79:XX:XX:XX)
  const handleGenerateMac = () => {
    const bytes = Array.from({ length: 3 }, () =>
      Math.floor(Math.random() * 256)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()
    );
    setFormMac(`00:1A:79:${bytes.join(':')}`);
  };

  // Format MAC address input automatically with colons
  const handleMacChange = (val: string) => {
    let clean = val.replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 12);
    const parts = clean.match(/.{1,2}/g);
    setFormMac(parts ? parts.join(':') : clean);
  };

  // Test Connection
  const handleTestConnection = async () => {
    setIsTesting(true);
    setDiagnostic(null);
    try {
      const isDemo = formUrl.includes('demo') || formName.toLowerCase().includes('demo');
      const res = await StalkerApi.testConnection({
        portalUrl: formUrl,
        macAddress: formMac,
        isDemo
      });
      setDiagnostic(res);
    } catch (err: any) {
      setDiagnostic({
        success: false,
        pingMs: 0,
        accountValid: false,
        accountStatus: 'Connection Failed',
        message: err.message || 'Error communicating with portal server'
      });
    } finally {
      setIsTesting(false);
    }
  };

  // Save changes
  const handleSave = () => {
    const updated: PortalProfile = {
      id: selectedProfileId || `profile-${Date.now()}`,
      name: formName || 'Stalker Portal',
      portalUrl: formUrl,
      macAddress: formMac,
      isDemo: formUrl.includes('demo') || formName.toLowerCase().includes('demo'),
      isActive: true,
      createdAt: Date.now()
    };
    onSaveProfile(updated);
    onClose();
  };

  // Create new profile template
  const handleCreateNew = () => {
    const newId = `profile-${Date.now()}`;
    setSelectedProfileId(newId);
    setFormName('New Stalker Portal');
    setFormUrl('http://example-portal.com:8080/c/');
    handleGenerateMac();
    setDiagnostic(null);
  };

  // Preset quick fill: Aura Showcase Demo
  const handleLoadDemoPreset = () => {
    setFormName('Aura Cloud Showcase');
    setFormUrl('http://demo.aura-iptv.internal:8080/c/');
    setFormMac('00:1A:79:B8:3F:12');
    setDiagnostic(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl glass-panel rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shadow-glow">
              <Server className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Stalker & Ministra Portal Profiles</h2>
              <p className="text-xs text-slate-400">Configure portal endpoints, MAC hardware spoofing & test connections</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Profile Sidebar List */}
          <div className="md:col-span-4 border-r border-white/5 pr-4 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Profiles</span>
              <button
                onClick={handleCreateNew}
                className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium px-2 py-1 rounded-lg hover:bg-indigo-500/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="space-y-1.5">
              {profiles.map(p => {
                const isSelected = p.id === selectedProfileId;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectProfile(p)}
                    className={`p-3 rounded-xl cursor-pointer border transition-all ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-glow'
                        : 'bg-white/[0.02] border-white/5 text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs truncate max-w-[130px]">{p.name}</span>
                      {p.id === activeProfile.id && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                      {p.macAddress}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Preset */}
            <div className="pt-4 border-t border-white/5">
              <button
                onClick={handleLoadDemoPreset}
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-medium bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Demo Showcase Preset
              </button>
            </div>
          </div>

          {/* Form and Test Diagnostic */}
          <div className="md:col-span-8 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Portal Profile Name
              </label>
              <input
                type="text"
                value={formName}
                onChange={e => setFormName(e.target.value)}
                placeholder="e.g., Home Stalker MAG Portal"
                className="w-full bg-[#111726] text-xs text-white rounded-xl px-3.5 py-2.5 border border-white/10 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Portal Server URL
              </label>
              <input
                type="text"
                value={formUrl}
                onChange={e => setFormUrl(e.target.value)}
                placeholder="http://domain.com:8080/c/ or /stalker_portal/server/load.php"
                className="w-full bg-[#111726] text-xs font-mono text-white rounded-xl px-3.5 py-2.5 border border-white/10 focus:border-indigo-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Enter your provider portal URL. Aura automatically detects standard endpoints (<code className="text-indigo-400">/server/load.php</code>).
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Infomir Virtual MAC Address
                </label>
                <button
                  type="button"
                  onClick={handleGenerateMac}
                  className="flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                >
                  <Cpu className="w-3 h-3" /> Generate Random Infomir MAC
                </button>
              </div>
              <input
                type="text"
                value={formMac}
                onChange={e => handleMacChange(e.target.value)}
                placeholder="00:1A:79:XX:XX:XX"
                maxLength={17}
                className="w-full bg-[#111726] text-xs font-mono tracking-widest text-white rounded-xl px-3.5 py-2.5 border border-white/10 focus:border-indigo-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Standard Infomir MAG prefixes start with <code className="text-indigo-400 font-mono">00:1A:79</code>.
              </p>
            </div>

            {/* Diagnostic Result Box */}
            {diagnostic && (
              <div
                className={`p-4 rounded-2xl border text-xs animate-in fade-in duration-200 ${
                  diagnostic.success
                    ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/20 border-rose-500/40 text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold mb-2">
                  {diagnostic.success ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                  )}
                  <span>{diagnostic.success ? 'Diagnostic Succeeded' : 'Diagnostic Alert'}</span>
                </div>

                <div className="space-y-1 font-mono text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Round-trip Ping:</span>
                    <span>{diagnostic.pingMs}ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Account Status:</span>
                    <span className="font-semibold text-white">{diagnostic.accountStatus}</span>
                  </div>
                  {diagnostic.expiryDate && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Subscription Expiry:</span>
                      <span className="text-cyan-300">{diagnostic.expiryDate}</span>
                    </div>
                  )}
                  {diagnostic.genreCount !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Available Genres:</span>
                      <span>{diagnostic.genreCount} Categories</span>
                    </div>
                  )}
                </div>

                <p className="mt-2 text-[11px] text-slate-400 border-t border-white/10 pt-2">
                  {diagnostic.message}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-colors disabled:opacity-50"
              >
                <Wifi className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                {isTesting ? 'Testing Handshake...' : 'Test Connection'}
              </button>

              <div className="flex items-center gap-2">
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(selectedProfileId)}
                    className="p-2.5 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Delete Profile"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-glow transition-all"
                >
                  Save & Connect
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
