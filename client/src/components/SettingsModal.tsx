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
  Wifi,
  SlidersHorizontal,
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

  const handleSelectProfile = (p: PortalProfile) => {
    setSelectedProfileId(p.id);
    setFormName(p.name);
    setFormUrl(p.portalUrl);
    setFormMac(p.macAddress);
    setDiagnostic(null);
  };

  const handleGenerateMac = () => {
    const bytes = Array.from({ length: 3 }, () =>
      Math.floor(Math.random() * 256)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()
    );
    setFormMac(`00:1A:79:${bytes.join(':')}`);
  };

  const handleMacChange = (val: string) => {
    let clean = val.replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 12);
    const parts = clean.match(/.{1,2}/g);
    setFormMac(parts ? parts.join(':') : clean);
  };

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

  const handleCreateNew = () => {
    const newId = `profile-${Date.now()}`;
    setSelectedProfileId(newId);
    setFormName('New Stalker Portal');
    setFormUrl('http://example-portal.com:8080/c/');
    handleGenerateMac();
    setDiagnostic(null);
  };

  const handleLoadDemoPreset = () => {
    setFormName('Aura Cloud Showcase');
    setFormUrl('http://demo.aura-iptv.internal:8080/c/');
    setFormMac('00:1A:79:B8:3F:12');
    setDiagnostic(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0d0f0f]/80 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-[#171b1a] border border-[#2b3331] rounded-sm overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#141817] border-b border-[#2b3331] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#14b8a6]" />
            <div>
              <h3 className="font-display font-bold text-sm tracking-tight text-[#e3e7e5]">
                Stalker Middleware Configuration
              </h3>
              <p className="font-mono text-[10px] text-[#8e9995]">MAG250 Virtual Identity & Target Server</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#8e9995] hover:text-[#e3e7e5] rounded-sm transition-colors duration-150"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 overflow-y-auto">
          {/* Profile Selector List */}
          <div className="md:col-span-4 border-r border-[#2b3331] pr-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8e9995]">Profiles</span>
              <button
                onClick={handleCreateNew}
                className="flex items-center gap-1 font-mono text-[10px] text-[#14b8a6] hover:underline"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>

            <div className="space-y-1">
              {profiles.map(p => {
                const isSelected = p.id === selectedProfileId;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectProfile(p)}
                    className={`p-2 rounded-sm cursor-pointer border transition-colors duration-150 ${
                      isSelected
                        ? 'bg-[#1f2624] border-[#14b8a6] text-[#e3e7e5]'
                        : 'bg-[#141817] border-[#262e2c] text-[#8e9995] hover:text-[#e3e7e5]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="truncate max-w-[110px]">{p.name}</span>
                      {p.id === activeProfile.id && (
                        <span className="font-mono text-[8px] px-1 py-0.2 bg-[#14b8a6]/20 text-[#14b8a6] rounded-sm font-bold">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[9px] opacity-70 mt-1 truncate">
                      {p.macAddress}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <button
                onClick={handleLoadDemoPreset}
                className="w-full py-1.5 px-2 bg-[#1b201f] hover:bg-[#222827] border border-[#2b3331] text-[#8e9995] hover:text-[#e3e7e5] font-mono text-[10px] rounded-sm transition-colors duration-150"
              >
                Reset Demo Preset
              </button>
            </div>
          </div>

          {/* Configuration Form */}
          <div className="md:col-span-8 space-y-3 font-mono text-xs">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#8e9995] mb-1">
                Profile Title
              </label>
              <input
                type="text"
                value={formName}
                onChange={e => setFormName(e.target.value)}
                placeholder="Stalker Gateway"
                className="w-full bg-[#131616] text-[#e3e7e5] px-2.5 py-1.5 border border-[#2b3331] focus:border-[#14b8a6] focus:outline-none rounded-sm"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#8e9995] mb-1">
                Portal Target URL
              </label>
              <input
                type="text"
                value={formUrl}
                onChange={e => setFormUrl(e.target.value)}
                placeholder="http://domain.com:8080/c/"
                className="w-full bg-[#131616] text-[#e3e7e5] px-2.5 py-1.5 border border-[#2b3331] focus:border-[#14b8a6] focus:outline-none rounded-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] uppercase tracking-wider text-[#8e9995]">
                  Virtual Infomir MAC
                </label>
                <button
                  type="button"
                  onClick={handleGenerateMac}
                  className="text-[10px] text-[#14b8a6] hover:underline"
                >
                  Generate 00:1A:79
                </button>
              </div>
              <input
                type="text"
                value={formMac}
                onChange={e => handleMacChange(e.target.value)}
                placeholder="00:1A:79:XX:XX:XX"
                maxLength={17}
                className="w-full bg-[#131616] text-[#14b8a6] font-bold tracking-widest px-2.5 py-1.5 border border-[#2b3331] focus:border-[#14b8a6] focus:outline-none rounded-sm"
              />
            </div>

            {/* Diagnostic Box */}
            {diagnostic && (
              <div
                className={`p-2.5 border rounded-sm text-[11px] ${
                  diagnostic.success
                    ? 'bg-[#152320] border-[#14b8a6] text-[#14b8a6]'
                    : 'bg-[#261619] border-[#f43f5e] text-[#f43f5e]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold mb-1">
                  {diagnostic.success ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  <span>{diagnostic.success ? 'DIAGNOSTIC PASSED' : 'DIAGNOSTIC FAILED'}</span>
                </div>
                <div className="text-[10px] text-[#e3e7e5] space-y-0.5">
                  <div>Latency: {diagnostic.pingMs}ms | Status: {diagnostic.accountStatus}</div>
                  {diagnostic.expiryDate && <div>Expiry: {diagnostic.expiryDate}</div>}
                  <div className="text-[#8e9995] mt-1">{diagnostic.message}</div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting}
                className="px-3 py-1.5 bg-[#1b201f] hover:bg-[#222827] text-[#e3e7e5] border border-[#2b3331] rounded-sm transition-colors duration-150 disabled:opacity-50"
              >
                {isTesting ? 'Handshaking...' : 'Test Handshake'}
              </button>

              <div className="flex items-center gap-2">
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(selectedProfileId)}
                    className="p-1.5 text-[#f43f5e] hover:bg-[#261619] rounded-sm transition-colors duration-150"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-1.5 bg-[#14b8a6] text-[#042f2e] font-bold rounded-sm hover:bg-[#2dd4bf] transition-colors duration-150"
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
