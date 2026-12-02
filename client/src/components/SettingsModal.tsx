import React, { useState, useEffect } from 'react';
import { PortalProfile, ConnectionDiagnostic } from '../types';
import { StalkerApi } from '../services/api';
import { StbxLogo } from './StbxLogo';
import { BRAND } from '../config/brand';
import {
  generateRandomMac,
  generateRandomSerial,
  generateRandomDeviceId,
  generateSerialFromMac
} from '../utils/hardwareIdentity';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Radio,
  Palette,
  Tv,
  Volume2,
  Info,
  Check,
  Server,
  Calendar,
  Github,
  ExternalLink,
  Shield,
  Type,
  Coffee
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: PortalProfile[];
  activeProfile: PortalProfile;
  onSaveProfile: (profile: PortalProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onSwitchProfile: (profile: PortalProfile) => void;
  initialTab?: 'general' | 'video' | 'audio' | 'portal' | 'about';
}

type SettingsTab = 'general' | 'video' | 'audio' | 'portal' | 'about';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  profiles,
  activeProfile,
  onSaveProfile,
  onDeleteProfile,
  onSwitchProfile,
  initialTab = 'general'
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  // Portal form state
  const [selectedProfileId, setSelectedProfileId] = useState<string>(activeProfile.id);
  const [formName, setFormName] = useState<string>(activeProfile.name);
  const [formUrl, setFormUrl] = useState<string>(activeProfile.portalUrl);
  const [formMac, setFormMac] = useState<string>(activeProfile.macAddress);
  const [formSerial, setFormSerial] = useState<string>(
    activeProfile.serialNumber || generateSerialFromMac(activeProfile.macAddress)
  );
  const [formSendHwInfo, setFormSendHwInfo] = useState<boolean>(activeProfile.sendHwInfo === true);
  const [showAdvancedHw, setShowAdvancedHw] = useState<boolean>(false);
  const [formStbType, setFormStbType] = useState<string>(activeProfile.stbType || 'MAG250');
  const [formHwVersion, setFormHwVersion] = useState<string>(activeProfile.hwVersion || '1.7-BD-00');
  const [formDeviceId, setFormDeviceId] = useState<string>(activeProfile.deviceId || '');
  const [formDeviceId2, setFormDeviceId2] = useState<string>(activeProfile.deviceId2 || '');
  const [formSignature, setFormSignature] = useState<string>(activeProfile.signature || '');
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isClearingCache, setIsClearingCache] = useState<boolean>(false);
  const [diagnostic, setDiagnostic] = useState<ConnectionDiagnostic | null>(null);

  // General & Theme settings
  const [accentColor, setAccentColor] = useState<string>(() => {
    return localStorage.getItem('stbx_theme_color') || '#e11d48';
  });
  const [bgTone, setBgTone] = useState<string>(() => {
    return localStorage.getItem('stbx_theme_bg') || 'obsidian';
  });
  const [enableAmbilight, setEnableAmbilight] = useState<boolean>(() => {
    const v = localStorage.getItem('stbx_ambilight');
    return v !== 'false';
  });
  const [fontPairing, setFontPairing] = useState<string>(() => {
    return localStorage.getItem('stbx_font_pairing') || 'bricolage-hanken';
  });

  // Video settings
  const [enableHardware4K, setEnableHardware4K] = useState<boolean>(() => {
    const v = localStorage.getItem('stbx_hw_4k');
    return v !== 'false';
  });
  const [bufferMode, setBufferMode] = useState<string>(() => {
    return localStorage.getItem('stbx_buffer_mode') || 'balanced';
  });
  const [playerEngine, setPlayerEngine] = useState<string>(() => {
    return localStorage.getItem('stbx_player_engine') || 'auto';
  });
  const [defaultAspect, setDefaultAspect] = useState<string>(() => {
    return localStorage.getItem('stbx_default_aspect') || '16:9';
  });

  // Player control bar hover & idle hide timing
  const [controlsTimeout, setControlsTimeout] = useState<number>(() => {
    const v = localStorage.getItem('stbx_controls_timeout');
    return v !== null ? parseFloat(v) : 3.5;
  });
  const [mouseLeaveDelay, setMouseLeaveDelay] = useState<number>(() => {
    const v = localStorage.getItem('stbx_mouseleave_timeout');
    return v !== null ? parseFloat(v) : 1.0;
  });

  // Audio settings
  const [audioMode, setAudioMode] = useState<string>(() => {
    return localStorage.getItem('stbx_audio_mode') || 'surround';
  });
  const [muteOnMinimize, setMuteOnMinimize] = useState<boolean>(() => {
    const v = localStorage.getItem('stbx_mute_minimize');
    return v === 'true';
  });

  // Subscription expiration date (YYYY-MM-DD)
  const [subExpiryDate, setSubExpiryDate] = useState<string>(() => {
    return localStorage.getItem('stbx_sub_expiry') || '';
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSelectedProfileId(activeProfile.id);
      setFormName(activeProfile.name);
      setFormUrl(activeProfile.portalUrl);
      setFormMac(activeProfile.macAddress);
      setFormSerial(activeProfile.serialNumber || generateSerialFromMac(activeProfile.macAddress));
      setFormSendHwInfo(activeProfile.sendHwInfo === true);
      setFormStbType(activeProfile.stbType || 'MAG250');
      setFormHwVersion(activeProfile.hwVersion || '1.7-BD-00');
      setFormDeviceId(activeProfile.deviceId || '');
      setFormDeviceId2(activeProfile.deviceId2 || '');
      setFormSignature(activeProfile.signature || '');
      setDiagnostic(null);
    }
  }, [isOpen, initialTab, activeProfile]);

  if (!isOpen) return null;

  const handleSelectProfile = (p: PortalProfile) => {
    setSelectedProfileId(p.id);
    setFormName(p.name);
    setFormUrl(p.portalUrl);
    setFormMac(p.macAddress);
    setFormSerial(p.serialNumber || generateSerialFromMac(p.macAddress));
    setFormSendHwInfo(p.sendHwInfo === true);
    setFormStbType(p.stbType || 'MAG250');
    setFormHwVersion(p.hwVersion || '1.7-BD-00');
    setFormDeviceId(p.deviceId || '');
    setFormDeviceId2(p.deviceId2 || '');
    setFormSignature(p.signature || '');
    setDiagnostic(null);
  };

  const handleGenerateMac = () => {
    const newMac = generateRandomMac();
    setFormMac(newMac);
    setFormSerial(generateSerialFromMac(newMac));
  };

  const handleGenerateSerial = () => {
    setFormSerial(generateRandomSerial());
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
        serialNumber: formSerial.trim().toUpperCase() || generateSerialFromMac(formMac),
        sendHwInfo: formSendHwInfo,
        stbType: formStbType.trim().toUpperCase() || 'MAG250',
        hwVersion: formHwVersion.trim() || '1.7-BD-00',
        deviceId: formDeviceId.trim().toUpperCase() || undefined,
        deviceId2: formDeviceId2.trim().toUpperCase() || undefined,
        signature: formSignature.trim().toUpperCase() || undefined,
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

  const handleClearCache = async () => {
    setIsClearingCache(true);
    try {
      const res = await StalkerApi.clearCache();
      setDiagnostic({
        success: res.success,
        pingMs: 0,
        accountValid: res.success,
        accountStatus: res.success ? 'Cache Cleared' : 'Clear Cache Failed',
        message: res.message
      });
    } finally {
      setIsClearingCache(false);
    }
  };

  const handleSavePortal = () => {
    if (!formName.trim() || !formUrl.trim() || !formMac.trim()) return;

    const cleanMac = formMac.trim().toUpperCase();
    const cleanSerial = formSerial.trim().toUpperCase() || generateSerialFromMac(cleanMac);
    const isDemo = formUrl.includes('demo') || formName.toLowerCase().includes('demo');
    const updated: PortalProfile = {
      id: selectedProfileId,
      name: formName.trim(),
      portalUrl: formUrl.trim(),
      macAddress: cleanMac,
      serialNumber: cleanSerial,
      sendHwInfo: formSendHwInfo,
      stbType: formStbType.trim().toUpperCase() || 'MAG250',
      hwVersion: formHwVersion.trim() || '1.7-BD-00',
      deviceId: formDeviceId.trim().toUpperCase() || undefined,
      deviceId2: formDeviceId2.trim().toUpperCase() || undefined,
      signature: formSignature.trim().toUpperCase() || undefined,
      isActive: selectedProfileId === activeProfile.id,
      isDemo
    };

    onSaveProfile(updated);
    if (selectedProfileId === activeProfile.id) {
      onSwitchProfile(updated);
    }
    onClose();
  };

  const handleCreateNewProfile = () => {
    const macAddress = generateRandomMac();
    const serialNumber = generateSerialFromMac(macAddress);
    const newId = `profile-${Date.now()}`;
    const newProf: PortalProfile = {
      id: newId,
      name: 'New Stalker Portal',
      portalUrl: 'http://',
      macAddress,
      serialNumber,
      isActive: false
    };

    onSaveProfile(newProf);
    setSelectedProfileId(newId);
    setFormName(newProf.name);
    setFormUrl(newProf.portalUrl);
    setFormMac(newProf.macAddress);
    setFormSerial(serialNumber);
    setFormSendHwInfo(false);
    setFormStbType('MAG250');
    setFormHwVersion('1.7-BD-00');
    setFormDeviceId('');
    setFormDeviceId2('');
    setFormSignature('');
    setDiagnostic(null);
  };

  const handleDeleteProfile = () => {
    if (profiles.length <= 1) return;
    onDeleteProfile(selectedProfileId);
    const remain = profiles.filter(p => p.id !== selectedProfileId);
    if (remain.length > 0) {
      handleSelectProfile(remain[0]);
    }
  };

  const handleAccentChange = (color: string) => {
    setAccentColor(color);
    localStorage.setItem('stbx_theme_color', color);
    document.documentElement.style.setProperty('--theme-accent', color);
  };

  const handleBgToneChange = (tone: string) => {
    setBgTone(tone);
    localStorage.setItem('stbx_theme_bg', tone);
    document.documentElement.setAttribute('data-bg', tone);
  };

  const handleFontPairingChange = (pairingId: string) => {
    setFontPairing(pairingId);
    localStorage.setItem('stbx_font_pairing', pairingId);
    document.documentElement.setAttribute('data-font', pairingId);
  };

  const handleToggleAmbilight = () => {
    const val = !enableAmbilight;
    setEnableAmbilight(val);
    localStorage.setItem('stbx_ambilight', val ? 'true' : 'false');
  };

  const handleToggle4K = () => {
    const val = !enableHardware4K;
    setEnableHardware4K(val);
    localStorage.setItem('stbx_hw_4k', val ? 'true' : 'false');
  };

  const handleBufferModeChange = (mode: string) => {
    setBufferMode(mode);
    localStorage.setItem('stbx_buffer_mode', mode);
  };

  const handleControlsTimeoutChange = (val: number) => {
    setControlsTimeout(val);
    localStorage.setItem('stbx_controls_timeout', String(val));
    window.dispatchEvent(new Event('stbx_controls_settings_changed'));
  };

  const handleMouseLeaveDelayChange = (val: number) => {
    setMouseLeaveDelay(val);
    localStorage.setItem('stbx_mouseleave_timeout', String(val));
    window.dispatchEvent(new Event('stbx_controls_settings_changed'));
  };

  const handleAudioModeChange = (mode: string) => {
    setAudioMode(mode);
    localStorage.setItem('stbx_audio_mode', mode);
  };

  const handleSubExpiryChange = (dateStr: string) => {
    setSubExpiryDate(dateStr);
    if (dateStr) {
      localStorage.setItem('stbx_sub_expiry', dateStr);
    } else {
      localStorage.removeItem('stbx_sub_expiry');
    }
  };

  const handleAddMonthsToExpiry = (months: number) => {
    const base = subExpiryDate ? new Date(subExpiryDate + 'T00:00:00') : new Date();
    base.setMonth(base.getMonth() + months);
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    const dd = String(base.getDate()).padStart(2, '0');
    const nextDate = `${yyyy}-${mm}-${dd}`;
    handleSubExpiryChange(nextDate);
  };

  const getSubExpiryInfo = (dateStr: string) => {
    if (!dateStr) {
      return {
        status: 'unset',
        label: 'No Expiration Set',
        details: 'Select or input your IPTV subscription end date to track remaining days and renewal alerts.',
        badgeClass: 'text-white/50 bg-white/10 border-white/10',
        alertLevel: 'none',
        days: null
      };
    }
    const target = new Date(dateStr + 'T00:00:00');
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const diffMs = target.getTime() - now.getTime();
    const days = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (days < 0) {
      return {
        status: 'expired',
        label: `Subscription Expired`,
        details: `Your subscription ended ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago. Please renew with your IPTV provider.`,
        badgeClass: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
        alertLevel: 'danger',
        days
      };
    }
    if (days === 0) {
      return {
        status: 'today',
        label: `Expires Today!`,
        details: `Your subscription expires at midnight today. Renew now to avoid stream interruption.`,
        badgeClass: 'text-amber-400 bg-amber-500/20 border-amber-500/40 animate-pulse',
        alertLevel: 'warning',
        days
      };
    }
    if (days <= 7) {
      return {
        status: 'soon',
        label: `Expiring Soon — ${days} Day${days === 1 ? '' : 's'} Left`,
        details: `Your subscription is about to end in ${days} day${days === 1 ? '' : 's'}. Renew soon with your provider.`,
        badgeClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
        alertLevel: 'warning',
        days
      };
    }
    return {
      status: 'active',
      label: `Active — ${days} Days Remaining`,
      details: `Your service is active until ${new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}.`,
      badgeClass: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
      alertLevel: 'good',
      days
    };
  };

  const expiryInfo = getSubExpiryInfo(subExpiryDate);

  const colorOptions = [
    { label: 'Bordeaux Wine', value: '#e11d48' },
    { label: 'Royal Cobalt', value: '#2563eb' },
    { label: 'Emerald Jade', value: '#059669' },
    { label: 'Warm Amber', value: '#d97706' },
    { label: 'Amethyst Violet', value: '#7c3aed' },
    { label: 'Electric Cyan', value: '#06b6d4' },
    { label: 'Sunset Coral', value: '#f97316' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="STBX Preferences"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-2xl"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-[#18171b]/95 border border-white/[0.12] rounded-[24px] shadow-[0_32px_96px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col h-[600px]"
      >
        {/* Modal Window Titlebar */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between" data-tauri-drag-region>
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-sm text-white tracking-tight">Preferences</span>
            <span className="text-xs text-white/50 tracking-wider font-semibold">STBX</span>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Master-Detail Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Settings Sidebar Navigation */}
          <aside className="w-56 border-r border-white/[0.08] bg-black/20 p-3 space-y-1 shrink-0">
            <button
              onClick={() => setActiveTab('general')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'general'
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Palette className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>Theme & Display</span>
            </button>

            <button
              onClick={() => setActiveTab('video')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'video'
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Tv className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>Playback & Video</span>
            </button>

            <button
              onClick={() => setActiveTab('audio')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'audio'
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Volume2 className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>Audio System</span>
            </button>

            <button
              onClick={() => setActiveTab('portal')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'portal'
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Server className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>Stalker Portal</span>
            </button>

            <button
              onClick={() => setActiveTab('about')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === 'about'
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Info className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>About</span>
            </button>
          </aside>

          {/* Settings Content Pane */}
          <main className="flex-1 p-6 overflow-y-auto">
            {/* 1. GENERAL / THEME TAB */}
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-white tracking-tight">Appearance & Theme</h3>
                  <p className="text-xs text-[#86868b] mt-0.5">Customize color accents and playback canvas</p>
                </div>

                {/* Accent Color Palette */}
                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Universal Accent Color</label>
                  <div className="flex flex-wrap items-center gap-3">
                    {colorOptions.map(c => (
                      <button
                        key={c.value}
                        onClick={() => handleAccentChange(c.value)}
                        className="group flex flex-col items-center gap-1.5"
                      >
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 shadow-md ring-2 ring-transparent group-hover:ring-white/20"
                          style={{ backgroundColor: c.value }}
                        >
                          {accentColor.toLowerCase() === c.value.toLowerCase() && (
                            <Check className="w-4 h-4 text-white drop-shadow" />
                          )}
                        </div>
                        <span className="text-[10px] text-white/60">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Canvas Tone Selection */}
                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Canvas Darkness</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'obsidian', label: 'Obsidian Night', desc: 'Deep subtle charcoal' },
                      { id: 'oled', label: 'True OLED Black', desc: 'Zero light emission' },
                      { id: 'charcoal', label: 'Dark Lacquer', desc: 'Warm cinema tint' }
                    ].map(tone => (
                      <button
                        key={tone.id}
                        onClick={() => handleBgToneChange(tone.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          bgTone === tone.id
                            ? 'bg-white/[0.10] border-white/20 shadow-sm'
                            : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-semibold text-white block">{tone.label}</span>
                        <span className="text-[10px] text-[#86868b] block mt-0.5">{tone.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Typography & Font Pairing Selection */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-white/80 block">Typography & Font Pairing</label>
                    <span className="text-[11px] text-[#86868b]">Hot-swappable interface typography</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'bricolage-hanken',
                        name: 'Bricolage + Hanken',
                        headingFont: 'Bricolage Grotesque',
                        bodyFont: 'Hanken Grotesk',
                        desc: 'Headings: Bricolage Grotesque • Body: Hanken Grotesk',
                        badge: 'Active Default'
                      },
                      {
                        id: 'geist',
                        name: 'Geist Sans + Mono',
                        headingFont: 'Geist',
                        bodyFont: 'Geist',
                        desc: 'Vercel technical precision typography engineered for high density',
                        badge: null
                      },
                      {
                        id: 'system',
                        name: 'Apple SF Pro Native',
                        headingFont: '-apple-system',
                        bodyFont: '-apple-system',
                        desc: 'Authentic macOS Sonoma native system font with optical weights',
                        badge: null
                      },
                      {
                        id: 'inter',
                        name: 'Inter Dynamic',
                        headingFont: 'Inter',
                        bodyFont: 'Inter',
                        desc: 'Highly legible, neutral international typeface for modern UI',
                        badge: null
                      }
                    ].map(f => {
                      const isSelected = fontPairing === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleFontPairingChange(f.id)}
                          className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                            isSelected
                              ? 'bg-white/[0.10] border-white/30 shadow-md ring-1 ring-white/20'
                              : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.07] hover:border-white/[0.14]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-white block">
                              {f.name}
                            </span>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] border border-[var(--theme-accent)]/30 text-[9px] font-bold uppercase tracking-wider">
                                Selected
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#86868b] block mb-2 leading-relaxed">
                            {f.desc}
                          </span>
                          <div
                            className="p-2 rounded-xl bg-black/40 border border-white/[0.06] text-white/90 text-xs truncate"
                          >
                            <span
                              className="font-bold block text-[13px] leading-tight mb-0.5"
                              style={{ fontFamily: f.id === 'bricolage-hanken' ? 'Bricolage Grotesque, sans-serif' : f.id === 'geist' ? 'Geist, sans-serif' : f.id === 'inter' ? 'Inter, sans-serif' : '-apple-system, sans-serif' }}
                            >
                              Heading Specimen
                            </span>
                            <span
                              className="text-[11px] text-white/60 block leading-tight"
                              style={{ fontFamily: f.id === 'bricolage-hanken' ? 'Hanken Grotesk, sans-serif' : f.id === 'geist' ? 'Geist, sans-serif' : f.id === 'inter' ? 'Inter, sans-serif' : '-apple-system, sans-serif' }}
                            >
                              Interface body copy and data labels
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambient Backlight Toggle */}
                <div
                  onClick={handleToggleAmbilight}
                  className="p-4 bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl cursor-pointer flex items-center justify-between transition-all"
                >
                  <div>
                    <span className="text-xs font-semibold text-white block">Ambient Ambilight Back-Glow</span>
                    <span className="text-[11px] text-[#86868b] block mt-0.5">
                      Projects soft blurred dynamic accent illumination behind the player frame.
                    </span>
                  </div>

                  <div
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ml-4 ${
                      enableAmbilight ? 'bg-[var(--theme-accent)]' : 'bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        enableAmbilight ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 2. PLAYBACK & VIDEO TAB */}
            {activeTab === 'video' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-white tracking-tight">Playback & Video</h3>
                  <p className="text-xs text-[#86868b] mt-0.5">Stream buffer performance and video acceleration</p>
                </div>

                {/* 4K Acceleration Switch */}
                <div
                  onClick={handleToggle4K}
                  className="p-4 bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl cursor-pointer flex items-center justify-between transition-all"
                >
                  <div>
                    <span className="text-xs font-semibold text-white block">
                      Hardware 4K Stream Acceleration
                    </span>
                    <span className="text-[11px] text-[#86868b] block mt-0.5">
                      Utilizes Apple Silicon & Metal hardware pipelines for HEVC decoding.
                    </span>
                  </div>

                  <div
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ml-4 ${
                      enableHardware4K ? 'bg-[var(--theme-accent)]' : 'bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        enableHardware4K ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>

                {/* Buffer Strategy */}
                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Stream Buffer Strategy</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'low-latency', label: 'Sub-Second Live', desc: 'Minimal buffer for live sports' },
                      { id: 'balanced', label: 'Balanced (Default)', desc: '15-second buffer safeguard' },
                      { id: 'deep-buffer', label: 'Deep Buffer', desc: '30-second buffer for weak Wi-Fi' }
                    ].map(b => (
                      <button
                        key={b.id}
                        onClick={() => handleBufferModeChange(b.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          bufferMode === b.id
                            ? 'bg-white/[0.10] border-white/20 shadow-sm'
                            : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-semibold text-white block">{b.label}</span>
                        <span className="text-[10px] text-[#86868b] block mt-0.5">{b.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Video Decoding Engine */}
                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Video Decoding Engine</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'auto', label: 'Auto (Recommended)', desc: 'Apple AVPlayer on WebKit, HLS.js elsewhere' },
                      { id: 'native', label: 'Apple AVPlayer', desc: 'Hardware deinterlacing for 1080i cable news' },
                      { id: 'hlsjs', label: 'HLS.js Pipeline', desc: 'Custom buffer with progressive demuxing' }
                    ].map(e => (
                      <button
                        key={e.id}
                        onClick={() => {
                          setPlayerEngine(e.id);
                          localStorage.setItem('stbx_player_engine', e.id);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          playerEngine === e.id
                            ? 'bg-white/[0.10] border-white/20 shadow-sm'
                            : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-semibold text-white block">{e.label}</span>
                        <span className="text-[10px] text-[#86868b] block mt-0.5">{e.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Default Aspect Ratio */}
                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Default Aspect Ratio</label>
                  <div className="flex items-center gap-2">
                    {['16:9', 'fill', '4:3'].map(asp => (
                      <button
                        key={asp}
                        onClick={() => {
                          setDefaultAspect(asp);
                          localStorage.setItem('stbx_default_aspect', asp);
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                          defaultAspect === asp
                            ? 'bg-white text-black border-white shadow-sm'
                            : 'bg-white/[0.04] text-white/70 border-white/[0.08] hover:text-white'
                        }`}
                      >
                        {asp.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Control Bar Idle Hover Time */}
                <div className="pt-3 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="text-xs font-semibold text-white block">
                        Control Bar Auto-Hide Duration
                      </span>
                      <span className="text-[11px] text-[#86868b] block mt-0.5">
                        How long the player controls stay visible when your cursor is idle on screen.
                      </span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-white px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08]">
                      {controlsTimeout === 0 ? 'Never (Always On)' : `${controlsTimeout.toFixed(1)}s`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-2.5">
                    {[
                      { val: 1.5, label: '1.5s (Quick)' },
                      { val: 3.0, label: '3.0s (Default)' },
                      { val: 5.0, label: '5.0s' },
                      { val: 8.0, label: '8.0s (Extended)' },
                      { val: 0, label: 'Always Visible' },
                    ].map(opt => (
                      <button
                        key={opt.val}
                        onClick={() => handleControlsTimeoutChange(opt.val)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          controlsTimeout === opt.val
                            ? 'bg-white text-black border-white shadow-sm'
                            : 'bg-white/[0.04] text-white/70 border-white/[0.08] hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {controlsTimeout > 0 && (
                    <div className="flex items-center gap-3 px-1 pt-1">
                      <span className="text-[10px] text-white/40 font-mono">1.0s</span>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        step="0.5"
                        value={controlsTimeout}
                        onChange={(e) => handleControlsTimeoutChange(parseFloat(e.target.value))}
                        className="flex-1 h-1.5 bg-white/20 rounded-lg cursor-pointer accent-white"
                      />
                      <span className="text-[10px] text-white/40 font-mono">12.0s</span>
                    </div>
                  )}
                </div>

                {/* When Cursor Leaves Screen */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="text-xs font-semibold text-white block">
                        When Cursor Leaves Screen
                      </span>
                      <span className="text-[11px] text-[#86868b] block mt-0.5">
                        How fast controls fade once your cursor moves away from the video player.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {[
                      { val: 0.4, label: 'Instant (0.4s)' },
                      { val: 1.0, label: '1.0s (Default)' },
                      { val: 2.0, label: '2.0s' },
                      { val: 0, label: 'Same as Idle' },
                    ].map(opt => (
                      <button
                        key={opt.val}
                        onClick={() => handleMouseLeaveDelayChange(opt.val)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          mouseLeaveDelay === opt.val
                            ? 'bg-white text-black border-white shadow-sm'
                            : 'bg-white/[0.04] text-white/70 border-white/[0.08] hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. AUDIO TAB */}
            {activeTab === 'audio' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-white tracking-tight">Audio System</h3>
                  <p className="text-xs text-[#86868b] mt-0.5">Surround sound pass-through and audio behavior</p>
                </div>

                <div>
                  <label className="text-xs font-medium text-white/80 block mb-2">Audio Output Format</label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'stereo', label: 'Stereo 2.0', desc: 'Standard headphone and laptop speakers' },
                      { id: 'surround', label: 'Dolby Digital 5.1 Passthrough', desc: 'Spatial surround for home theatre soundbars' }
                    ].map(a => (
                      <button
                        key={a.id}
                        onClick={() => handleAudioModeChange(a.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          audioMode === a.id
                            ? 'bg-white/[0.10] border-white/20 shadow-sm'
                            : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-semibold text-white block">{a.label}</span>
                        <span className="text-[10px] text-[#86868b] block mt-0.5">{a.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  onClick={() => {
                    const val = !muteOnMinimize;
                    setMuteOnMinimize(val);
                    localStorage.setItem('stbx_mute_minimize', val ? 'true' : 'false');
                  }}
                  className="p-4 bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl cursor-pointer flex items-center justify-between transition-all"
                >
                  <div>
                    <span className="text-xs font-semibold text-white block">Mute Stream When Minimized</span>
                    <span className="text-[11px] text-[#86868b] block mt-0.5">
                      Automatically silences stream audio when switching apps or minimizing window.
                    </span>
                  </div>

                  <div
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ml-4 ${
                      muteOnMinimize ? 'bg-[var(--theme-accent)]' : 'bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        muteOnMinimize ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 4. STALKER PORTAL TAB */}
            {activeTab === 'portal' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white tracking-tight">Stalker Middleware Configuration</h3>
                    <p className="text-xs text-[#86868b] mt-0.5">Manage portal addresses and virtual Infomir hardware MAC identities</p>
                  </div>
                  <button
                    onClick={handleCreateNewProfile}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Portal</span>
                  </button>
                </div>

                {/* Profiles Selector Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {profiles.map(p => {
                    const isSelected = p.id === selectedProfileId;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelectProfile(p)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border shrink-0 transition-all ${
                          isSelected
                            ? 'bg-white text-black border-white shadow-sm'
                            : 'bg-white/[0.04] text-white/70 border-white/[0.08] hover:text-white'
                        }`}
                      >
                        {p.name}
                        {p.id === activeProfile.id && ' (Active)'}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-white/50 uppercase tracking-wider mb-1">
                      Profile Label
                    </label>
                    <input
                      type="text"
                      value={formName}
                      onChange={e => setFormName(e.target.value)}
                      placeholder="My Portal"
                      className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3.5 py-2 text-xs text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-white/50 uppercase tracking-wider mb-1">
                      Portal Target URL
                    </label>
                    <input
                      type="text"
                      value={formUrl}
                      onChange={e => setFormUrl(e.target.value)}
                      placeholder="http://myportal.example:8080/c/"
                      className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3.5 py-2 text-xs text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-white/50 uppercase tracking-wider">
                        Virtual Infomir MAC Address
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateMac}
                        className="flex items-center gap-1 text-[11px] text-[var(--theme-accent)] hover:opacity-80 transition-opacity"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Generate Random</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={formMac}
                      onChange={e => handleMacChange(e.target.value)}
                      placeholder="00:1A:79:XX:XX:XX"
                      className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-white/50 uppercase tracking-wider">
                        Virtual Infomir Serial Number (S/N)
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateSerial}
                        className="flex items-center gap-1 text-[11px] text-[var(--theme-accent)] hover:opacity-80 transition-opacity"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Generate Random</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={formSerial}
                      onChange={e => setFormSerial(e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 13))}
                      placeholder="000000N000000"
                      className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Send H/W Info & Advanced Hardware Settings */}
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-white">Send H/W Info</p>
                        <p className="text-[11px] text-white/45">
                          Transmit MAG serial, device IDs, and signature during profile verification
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={formSendHwInfo}
                        onClick={() => setFormSendHwInfo(prev => !prev)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          formSendHwInfo ? 'bg-[var(--theme-accent)]' : 'bg-white/20'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            formSendHwInfo ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAdvancedHw(prev => !prev)}
                      className="flex items-center justify-between w-full pt-2 border-t border-white/[0.06] text-[11px] font-semibold text-white/60 hover:text-white transition-colors"
                    >
                      <span>Advanced Hardware Settings (STB Type, Device 1/2, Signature)</span>
                      <span>{showAdvancedHw ? 'Hide' : 'Show'}</span>
                    </button>

                    {showAdvancedHw && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-semibold text-white/50 uppercase tracking-wider mb-1">
                              STB Type
                            </label>
                            <select
                              value={formStbType}
                              onChange={e => setFormStbType(e.target.value)}
                              className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none"
                            >
                              {['MAG250', 'MAG254', 'MAG256', 'MAG322', 'MAG324', 'MAG420', 'MAG520'].map(t => (
                                <option key={t} value={t} className="bg-[#18171a] text-white">
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-white/50 uppercase tracking-wider mb-1">
                              H/W Version
                            </label>
                            <input
                              type="text"
                              value={formHwVersion}
                              onChange={e => setFormHwVersion(e.target.value)}
                              placeholder="1.7-BD-00"
                              className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-white/30 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">
                              Device ID 1
                            </label>
                            <button
                              type="button"
                              onClick={() => setFormDeviceId(generateRandomDeviceId())}
                              className="flex items-center gap-1 text-[10px] text-[var(--theme-accent)] hover:opacity-80"
                            >
                              <RefreshCw className="w-2.5 h-2.5" />
                              <span>Generate</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            value={formDeviceId}
                            onChange={e => setFormDeviceId(e.target.value.replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 64))}
                            placeholder="Auto-derived SHA-256 from MAC"
                            className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-1.5 text-[11px] font-mono text-white placeholder-white/30 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">
                              Device ID 2
                            </label>
                            <button
                              type="button"
                              onClick={() => setFormDeviceId2(generateRandomDeviceId())}
                              className="flex items-center gap-1 text-[10px] text-[var(--theme-accent)] hover:opacity-80"
                            >
                              <RefreshCw className="w-2.5 h-2.5" />
                              <span>Generate</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            value={formDeviceId2}
                            onChange={e => setFormDeviceId2(e.target.value.replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 64))}
                            placeholder="Auto-derived SHA-256 from S/N + MAC"
                            className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-1.5 text-[11px] font-mono text-white placeholder-white/30 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">
                              Signature
                            </label>
                            <button
                              type="button"
                              onClick={() => setFormSignature(generateRandomDeviceId())}
                              className="flex items-center gap-1 text-[10px] text-[var(--theme-accent)] hover:opacity-80"
                            >
                              <RefreshCw className="w-2.5 h-2.5" />
                              <span>Generate</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            value={formSignature}
                            onChange={e => setFormSignature(e.target.value.replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 64))}
                            placeholder="Auto-derived SHA-256 signature"
                            className="w-full bg-white/[0.05] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-1.5 text-[11px] font-mono text-white placeholder-white/30 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Diagnostic Box */}
                  {diagnostic && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs ${
                        diagnostic.success
                          ? 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-200'
                          : 'bg-rose-500/[0.08] border-rose-500/20 text-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold mb-1">
                        {diagnostic.success ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-rose-400" />
                        )}
                        <span>{diagnostic.success ? 'Diagnostic Passed' : 'Diagnostic Failed'}</span>
                      </div>
                      <p className="text-[11px] text-white/70">
                        Latency: {diagnostic.pingMs}ms · {diagnostic.message}
                      </p>
                    </div>
                  )}

                  {/* Portal Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestConnection}
                        disabled={isTesting}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white transition-all disabled:opacity-40"
                      >
                        <Radio className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>{isTesting ? 'Testing…' : 'Test Handshake'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleClearCache}
                        disabled={isClearingCache}
                        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-semibold text-white/80 hover:text-white transition-all disabled:opacity-40"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isClearingCache ? 'animate-spin' : ''}`} />
                        <span>{isClearingCache ? 'Clearing…' : 'Clear Cache'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {profiles.length > 1 && (
                        <button
                          type="button"
                          onClick={handleDeleteProfile}
                          className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete Portal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSavePortal}
                        className="px-5 py-2 rounded-full bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white font-semibold text-xs shadow-md shadow-[var(--theme-accent)]/25 transition-all active:scale-[0.98]"
                      >
                        Save & Connect
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 5. ABOUT TAB */}
            {activeTab === 'about' && (
              <div className="space-y-6">
                <div className="flex items-center gap-4 pb-4 border-b border-white/[0.08]">
                  <StbxLogo variant="badge" size={48} />
                  <div>
                    <h3 className="text-base font-bold text-white tracking-[0.16em]">STBX</h3>
                    <p className="text-xs text-white/60 mt-0.5">High-Performance IPTV Media Player</p>
                  </div>
                </div>

                {/* Software details */}
                <div className="p-4 bg-white/[0.04] border border-white/[0.08] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between text-xs pb-2.5 border-b border-white/[0.08]">
                    <span className="text-white/60">Software Version</span>
                    <span className="font-semibold text-white">{BRAND.releaseLabel}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs pb-2.5 border-b border-white/[0.08]">
                    <span className="text-white/60">License</span>
                    <span className="font-semibold text-emerald-400">Free Download</span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/60">Middleware Compatibility</span>
                    <span className="font-semibold text-white">Stalker / Ministra v5.2</span>
                  </div>
                </div>

                {/* Subscription Expiration Tracker */}
                <div className="p-5 bg-white/[0.04] border border-white/[0.08] rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[var(--theme-accent)]" />
                      <span className="text-xs font-semibold text-white">Subscription Tracker</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${expiryInfo.badgeClass}`}
                    >
                      {expiryInfo.label}
                    </span>
                  </div>

                  {/* Warning banner if expiring soon or expired */}
                  {expiryInfo.alertLevel === 'warning' && (
                    <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-xs font-semibold text-amber-300 block">Subscription Ending Soon</span>
                        <p className="text-[11px] text-amber-200/80 mt-0.5">{expiryInfo.details}</p>
                      </div>
                    </div>
                  )}

                  {expiryInfo.alertLevel === 'danger' && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-xs font-semibold text-rose-300 block">Subscription Expired</span>
                        <p className="text-[11px] text-rose-200/80 mt-0.5">{expiryInfo.details}</p>
                      </div>
                    </div>
                  )}

                  {expiryInfo.alertLevel === 'good' && (
                    <p className="text-[11px] text-emerald-300/80">
                      ✓ {expiryInfo.details}
                    </p>
                  )}

                  {/* Input Date Picker & Presets */}
                  <div className="space-y-2 pt-1">
                    <label className="block text-[11px] font-semibold text-white/50 uppercase tracking-wider">
                      Set Expiration Date
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={subExpiryDate}
                        onChange={e => handleSubExpiryChange(e.target.value)}
                        className="bg-white/[0.06] hover:bg-white/[0.09] focus:bg-white/[0.12] border border-white/[0.10] focus:border-[var(--theme-accent)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none transition-all flex-1 [color-scheme:dark]"
                      />
                      {subExpiryDate && (
                        <button
                          type="button"
                          onClick={() => handleSubExpiryChange('')}
                          className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] text-xs text-white/60 hover:text-white transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Quick Presets */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[10px] text-white/40 mr-1">Quick add:</span>
                      {[
                        { label: '+1 Mo', months: 1 },
                        { label: '+3 Mo', months: 3 },
                        { label: '+6 Mo', months: 6 },
                        { label: '+1 Yr', months: 12 }
                      ].map(preset => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleAddMonthsToExpiry(preset.months)}
                          className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.06] text-[10px] font-medium text-white/70 hover:text-white transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Support STBX / Buy Me a Coffee */}
                <div className="p-4 bg-amber-500/[0.06] border border-amber-500/20 rounded-2xl flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Coffee className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-semibold text-white">Keep STBX Free &amp; Running</span>
                    </div>
                    <p className="text-[11px] text-white/60 mt-1 leading-relaxed">
                      STBX is free to download with no paywalls or ads. If you enjoy using it, consider buying me a coffee to help cover development and hosting costs.
                    </p>
                  </div>

                  <a
                    href={BRAND.supportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold transition-all shadow-sm shadow-amber-500/20 shrink-0"
                  >
                    <Coffee className="w-4 h-4" />
                    <span>Buy Me a Coffee</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                </div>

                {/* Made by Vishal */}
                <div className="p-4 bg-white/[0.04] border border-white/[0.08] rounded-2xl flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">Made by {BRAND.authorName}</span>
                    </div>
                    <p className="text-[11px] text-white/50 mt-1">
                      {BRAND.tagline} for macOS and the web.
                    </p>
                  </div>

                  <a
                    href={BRAND.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.10] text-white text-xs font-medium transition-all group shrink-0"
                  >
                    <Github className="w-4 h-4 text-white/80 group-hover:text-white" />
                    <span>{BRAND.githubHandle}</span>
                    <ExternalLink className="w-3 h-3 text-white/40 group-hover:text-white/80" />
                  </a>
                </div>

                {/* Legal & Content Disclaimer */}
                <div className="p-4 bg-white/[0.02] border border-white/[0.06] rounded-2xl space-y-1.5">
                  <div className="flex items-center gap-2 text-white/50 text-[11px] font-semibold uppercase tracking-wider">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Legal & Content Disclaimer</span>
                  </div>
                  <p className="text-[11px] text-white/40 leading-relaxed">
                    STBX is an independent third-party client media player. STBX does not host, provide, broadcast, distribute, or resell any media streams, television channels, or video content. All content accessible through this software is provided solely by the user's configured Stalker / Ministra middleware portal subscriptions. Users are solely responsible for ensuring they have valid authorization and lawful rights to access their configured streams.
                  </p>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
