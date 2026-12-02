import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StbxLogo } from './StbxLogo';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

/**
 * Module-level lock ensures startup sound triggers strictly ONCE per application session.
 * Prevents multiple instances from firing during React re-renders or state changes on mount.
 */
let hasPlayedStartupSound = false;

function playStartupSound() {
  if (hasPlayedStartupSound) return;
  hasPlayedStartupSound = true;

  try {
    const audio = new Audio('/startup.mp3');
    audio.volume = 0.75;
    audio.play().catch(err => {
      console.debug('Autoplay policy deferred startup audio:', err);
    });
  } catch (err) {
    console.debug('Startup audio error:', err);
  }
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete, durationMs = 1500 }) => {
  const [isVisible, setIsVisible] = useState(true);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    // Play pitched bell one-shot once on mount
    playStartupSound();

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onCompleteRef.current(), 400); // Fluid fade into app
    }, durationMs);

    const handleSkip = () => {
      setIsVisible(false);
      setTimeout(() => onCompleteRef.current(), 180);
    };

    window.addEventListener('keydown', handleSkip, { once: true });
    window.addEventListener('click', handleSkip, { once: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleSkip);
      window.removeEventListener('click', handleSkip);
    };
  }, [durationMs]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#070609] select-none overflow-hidden cursor-default"
        >
          {/* Soft Ambient Radial Back-glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0, 0.35, 0.25], scale: [0.8, 1.15, 1.05] }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
            className="absolute w-[450px] h-[300px] rounded-full bg-[var(--theme-accent,#e11d48)]/25 blur-[100px] pointer-events-none"
          />

          {/* Clean, Minimalist STBX Logo & Wordmark */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center gap-4"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center text-[var(--theme-accent,#e11d48)] drop-shadow-[0_8px_32px_rgba(225,29,72,0.35)]">
              <StbxLogo size={72} variant="icon" />
            </div>

            <span className="text-2xl sm:text-3xl font-bold tracking-[0.25em] text-white">
              STBX
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
