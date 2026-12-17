import { createContext, useContext, useState } from "react";
import { isTouchDevice } from "../utils/deviceDetect";

// Performance Tiers
export const TIERS = {
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  LOW: "LOW",
};

// Settings for each tier
const SETTINGS = {
  [TIERS.HIGH]: {
    dpr: [1, 2], // Allow up to 2x pixel density
    shadows: true, // Enable shadows
    antialias: true,
    powerPreference: "high-performance",
    physicsStep: 1 / 60,
    textureQuality: "high",
    particleCount: 1.0, // 100% particles
  },
  [TIERS.MEDIUM]: {
    dpr: [1, 1.5],
    shadows: false, // Disable shadows for better mobile performance
    antialias: true,
    powerPreference: "default",
    physicsStep: 1 / 60,
    textureQuality: "medium",
    particleCount: 0.6, // 60% particles
  },
  [TIERS.LOW]: {
    dpr: [0.8, 1],
    shadows: false, // Disable shadows completely
    antialias: false, // Disable AA to maximize FPS
    powerPreference: "low-power",
    physicsStep: 1 / 45, // Slower physics updates if needed
    textureQuality: "low",
    particleCount: 0.3, // 30% particles
  },
};

const PerformanceContext = createContext(null);

export const usePerformance = () => {
  const context = useContext(PerformanceContext);
  if (!context) {
    throw new Error("usePerformance must be used within a PerformanceProvider");
  }
  return context;
};

function initialTier(isMobile) {
  if (navigator.deviceMemory && navigator.deviceMemory <= 4) return TIERS.LOW;
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
    return isMobile ? TIERS.LOW : TIERS.MEDIUM;
  }
  return isMobile ? TIERS.MEDIUM : TIERS.HIGH;
}

function mobileDpr(tier) {
  // Use screen area so rotating the phone or hiding its address bar keeps the same scale.
  const area = window.screen.width * window.screen.height;
  const low = tier === TIERS.LOW;
  const pixelBudget = low ? 2_100_000 : 3_600_000;
  const maxDpr = Math.min(low ? 2 : 3, Math.sqrt(pixelBudget / area));
  return [1, Math.max(1, maxDpr)];
}

export const PerformanceProvider = ({ children }) => {
  const isMobile = isTouchDevice() || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const [tier, setTier] = useState(() => initialTier(isMobile));

  // Function to manually downgrade tier (called by PerformanceMonitor)
  const downgradeTier = () => {
    setTier((current) => {
      if (current === TIERS.HIGH) return TIERS.MEDIUM;
      if (current === TIERS.MEDIUM) return TIERS.LOW;
      return TIERS.LOW;
    });
  };

  const value = {
    tier,
    settings: isMobile ? { ...SETTINGS[tier], dpr: mobileDpr(tier) } : SETTINGS[tier],
    downgradeTier,
  };

  return (
    <PerformanceContext.Provider value={value}>
      {children}
    </PerformanceContext.Provider>
  );
};
