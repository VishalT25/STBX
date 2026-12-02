import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Tv,
  Check,
  Copy,
  ArrowRight,
  Sparkles,
  Globe,
  Radio,
  RefreshCw,
  X,
  Sliders,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { PortalProfile } from '../types';
import { StbxLogo } from './StbxLogo';
import { StalkerApi } from '../services/api';
import { generateSerialFromMac } from '../utils/hardwareIdentity';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (profile: PortalProfile) => void;
  activeProfile?: PortalProfile;
}

const generateRandomMacAddress = () => {
  const hex = () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase();
  return `00:1A:79:${hex()}:${hex()}:${hex()}`;
};

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
  activeProfile
}) => {
  const [step, setStep] = useState<number>(1);
  const [profileName, setProfileName] = useState<string>(activeProfile?.name || 'STBX');
  const [portalUrl, setPortalUrl] = useState<string>(
    activeProfile?.portalUrl || ''
  );
  const [macAddress, setMacAddress] = useState<string>(
    activeProfile?.macAddress || generateRandomMacAddress()
  );
  const [copiedMac, setCopiedMac] = useState<boolean>(false);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [isManualMac, setIsManualMac] = useState<boolean>(false);
  const [pingResult, setPingResult] = useState<{
    success: boolean;
    latencyMs?: number;
    message?: string;
  } | null>(null);

  // Calibration toggles
  const [enableAmbilight, setEnableAmbilight] = useState<boolean>(true);
  const [enableHardware4K, setEnableHardware4K] = useState<boolean>(true);

  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Synchronize with active profile every time modal opens so it always displays current MAC
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      if (activeProfile) {
        setProfileName(activeProfile.name || 'STBX');
        setPortalUrl(activeProfile.portalUrl || '');
        setMacAddress(activeProfile.macAddress || generateRandomMacAddress());
      }
      setCopiedMac(false);
      setPingResult(null);
    }
  }, [isOpen, activeProfile]);

  if (!isOpen) return null;

  const generateRandomMac = () => {
    const hex = () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase();
    const newMac = `00:1A:79:${hex()}:${hex()}:${hex()}`;
    setMacAddress(newMac);
    setCopiedMac(false);
    setPingResult(null);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(macAddress);
    setCopiedMac(true);
    setTimeout(() => setCopiedMac(false), 2000);
  };

  const testHandshake = async () => {
    if (!portalUrl.trim()) return;
    setIsPinging(true);
    setPingResult(null);
    try {
      const isDemo = portalUrl.includes('demo') || profileName.toLowerCase().includes('demo');
      const cleanMac = macAddress.trim().toUpperCase();
      const res = await StalkerApi.testConnection({
        portalUrl: portalUrl.trim(),
        macAddress: cleanMac,
        serialNumber: activeProfile?.serialNumber || generateSerialFromMac(cleanMac),
        isDemo
      });
      setPingResult({
        success: res.success,
        latencyMs: res.pingMs,
        message: res.message || res.accountStatus
      });
    } catch (err: any) {
      setPingResult({
        success: false,
        latencyMs: 0,
        message: err.message || 'Connection failed'
      });
    } finally {
      setIsPinging(false);
    }
  };

  const handleFinish = () => {
    const cleanMac = macAddress.trim().toUpperCase();
    const saved: PortalProfile = {
      id: activeProfile?.id || `prof-${Date.now()}`,
      name: profileName.trim() || 'STBX',
      portalUrl: portalUrl.trim(),
      macAddress: cleanMac,
      serialNumber: activeProfile?.serialNumber || generateSerialFromMac(cleanMac),
      isActive: true,
      isDemo: false
    };

    localStorage.setItem('stbx_ambilight', enableAmbilight ? 'true' : 'false');
    localStorage.setItem('stbx_hw_4k', enableHardware4K ? 'true' : 'false');
    localStorage.setItem('stbx_onboarded', 'true');

    onComplete(saved);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Deep Apple Dimming Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-2xl"
      />

      {/* Floating Apple Setup Assistant Sheet */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="STBX Setup Assistant"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
        transition={shouldReduceMotion ? { duration: 0.15 } : { type: 'spring', damping: 32, stiffness: 380 }}
        className="relative w-full max-w-lg bg-[#18181b]/90 border border-white/[0.14] rounded-[28px] shadow-[0_32px_96px_rgba(0,0,0,0.85)] p-8 text-[#f5f5f7] z-10 overflow-hidden flex flex-col justify-between min-h-[520px]"
      >
        {/* Subtle Ambient Reflected Light */}
        <div className="absolute -top-32 -right-32 w-72 h-72 bg-[var(--theme-accent)]/15 rounded-full blur-[90px] pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-72 h-72 bg-[var(--theme-accent)]/10 rounded-full blur-[90px] pointer-events-none" />

        {/* Top Dismiss Button */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white/60 hover:text-white flex items-center justify-center transition-all duration-150"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Step Progression Content */}
        <div className="flex-1 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {/* STEP 1: AIRDROP-STYLE HARDWARE IDENTITY */}
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center pt-2"
              >
                <h2 className="text-2xl font-bold tracking-tight text-white mb-1.5">
                  Setup Wizard
                </h2>
                <p className="text-sm text-[#a1a1a6] max-w-sm mb-5 leading-relaxed">
                  Provide your active MAC address to your IPTV provider to activate your subscription.
                </p>

                {/* Identity Card */}
                <div className="w-full max-w-sm bg-white/[0.05] border border-white/[0.10] rounded-2xl p-5 mb-4 shadow-sm flex flex-col items-center">
                  <div className="flex items-center justify-between w-full mb-2">
                    <span className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider">
                      Current MAC Address
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-400">
                      Active
                    </span>
                  </div>

                  <span className="font-mono text-2xl font-bold tracking-wider text-white select-all mb-4">
                    {macAddress}
                  </span>

                  <div className="flex items-center gap-2.5 w-full">
                    <button
                      onClick={copyToClipboard}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                        copiedMac
                          ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                          : 'bg-white text-black hover:bg-white/90 shadow-sm'
                      }`}
                    >
                      {copiedMac ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Copied to Clipboard</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copy Address</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={generateRandomMac}
                      className="p-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white/70 hover:text-white transition-all duration-150"
                      title="Generate New Address"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Custom MAC manual override disclosure */}
                {!isManualMac ? (
                  <button
                    onClick={() => setIsManualMac(true)}
                    className="text-xs text-[#86868b] hover:text-[#f5f5f7] transition-colors"
                  >
                    Have an existing registered MAC?
                  </button>
                ) : (
                  <div className="w-full max-w-sm mt-1">
                    <input
                      type="text"
                      value={macAddress}
                      onChange={e => setMacAddress(e.target.value.toUpperCase())}
                      placeholder="00:1A:79:XX:XX:XX"
                      className="w-full bg-white/[0.06] border border-white/[0.12] focus:border-[var(--theme-accent)] rounded-xl px-3.5 py-2 text-center text-xs font-mono text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 2: PORTAL CONNECTION & HANDSHAKE */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center mb-5 text-[var(--theme-accent)]">
                  <Globe className="w-8 h-8" />
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
                  Connect Stalker Portal
                </h2>
                <p className="text-sm text-[#a1a1a6] max-w-sm mb-6 leading-relaxed">
                  Enter your provider portal URL. We will perform a direct handshake diagnostic.
                </p>

                <div className="w-full max-w-sm space-y-3 mb-4 text-left">
                  <div>
                    <label className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider block mb-1.5 ml-1">
                      Portal URL
                    </label>
                    <input
                      type="url"
                      value={portalUrl}
                      onChange={e => setPortalUrl(e.target.value)}
                      placeholder="http://your-iptv-portal.com/c"
                      className="w-full bg-white/[0.06] border border-white/[0.12] focus:border-[var(--theme-accent)] rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-[#86868b] uppercase tracking-wider block mb-1.5 ml-1">
                      Profile Label
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={e => setProfileName(e.target.value)}
                      placeholder="Living Room IPTV"
                      className="w-full bg-white/[0.06] border border-white/[0.12] focus:border-[var(--theme-accent)] rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Handshake Ping Action */}
                <div className="w-full max-w-sm flex items-center justify-between pt-1">
                  <button
                    onClick={testHandshake}
                    disabled={isPinging || !portalUrl.trim()}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white transition-all disabled:opacity-40"
                  >
                    {isPinging ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Radio className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    )}
                    <span>{isPinging ? 'Checking…' : 'Test Handshake'}</span>
                  </button>

                  {pingResult && (
                    <div className="flex items-center gap-1.5 text-xs">
                      {pingResult.success ? (
                        <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{pingResult.latencyMs} ms · Active</span>
                        </div>
                      ) : (
                        <div
                          className="flex items-center gap-1.5 text-rose-400 font-medium max-w-[200px]"
                          title={pingResult.message}
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{pingResult.message || 'Offline'}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-[10px] text-white/35 max-w-sm text-center pt-3">
                  STBX is a player client and does not supply media content. Connect only to legally authorized middleware portals.
                </p>
              </motion.div>
            )}

            {/* STEP 3: CINEMA CALIBRATION */}
            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center mb-5 text-[var(--theme-accent)]">
                  <Sparkles className="w-8 h-8" />
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
                  Display & Calibration
                </h2>
                <p className="text-sm text-[#a1a1a6] max-w-sm mb-6 leading-relaxed">
                  Tailor visual immersion and stream acceleration for your display.
                </p>

                <div className="w-full max-w-sm space-y-3 mb-4 text-left">
                  {/* Apple Switch 1: Ambilight */}
                  <div
                    onClick={() => setEnableAmbilight(!enableAmbilight)}
                    className="p-4 bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl cursor-pointer flex items-center justify-between transition-all"
                  >
                    <div>
                      <span className="text-sm font-semibold text-white block">
                        Ambient Ambilight Back-Glow
                      </span>
                      <span className="text-xs text-white/60 block mt-0.5">
                        Reflects soft dynamic illumination behind the video canvas.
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

                  {/* Apple Switch 2: 4K Acceleration */}
                  <div
                    onClick={() => setEnableHardware4K(!enableHardware4K)}
                    className="p-4 bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl cursor-pointer flex items-center justify-between transition-all"
                  >
                    <div>
                      <span className="text-sm font-semibold text-white block">
                        Hardware 4K Stream Acceleration
                      </span>
                      <span className="text-xs text-white/60 block mt-0.5">
                        Direct Apple Silicon HEVC & Metal video pipeline.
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
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Pagination & Primary Navigation */}
        <div className="pt-6 flex items-center justify-between">
          {/* iOS Pagination Dots */}
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  i === step ? 'bg-white' : 'bg-white/20'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#86868b] hover:text-white transition-colors"
              >
                Back
              </button>
            )}

            {step < 3 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-black hover:bg-white/90 text-xs font-semibold transition-all active:scale-[0.98] shadow-sm"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleFinish}
                className="flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[var(--theme-accent)] text-white hover:bg-[var(--theme-accent-hover)] text-xs font-semibold transition-all active:scale-[0.98] shadow-lg shadow-[var(--theme-accent)]/25"
              >
                <span>Launch STBX</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
