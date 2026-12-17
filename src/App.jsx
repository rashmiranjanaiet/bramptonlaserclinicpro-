import { useState, Suspense, useEffect, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture, PerformanceMonitor } from '@react-three/drei';

import Preloader from './components/dom/Preloader';
import { SECOND_DOOR_URL, SECOND_DOOR_Z } from './config/clinicTour';
import ClinicTour from './components/dom/ClinicTour';
import PaperTransition from './components/dom/PaperTransition';
import { useAudio } from './context/AudioManager';
import { AudioProvider } from './context/AudioProvider';
import { PerformanceProvider, TIERS, usePerformance } from './context/PerformanceContext';
import { SceneProvider } from './context/SceneProvider';
import { useScene } from './context/SceneContext';
import NavigationUI from './components/ui/NavigationUI';
import GlobalOverlay from './components/ui/GlobalOverlay';
import ScreenReaderOverlay from './components/ui/ScreenReaderOverlay';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { CORRIDOR_TEXTURES } from './config/texturePreloadList';
import Experience from './components/canvas/Experience';

import './styles/main.scss';

// Start the textures visible through the glass in parallel with the 3D code.
CORRIDOR_TEXTURES.forEach(path => useTexture.preload(path));

// Helper component to handle global audio enable on interaction
const GlobalAudioEnabler = () => {
  const { enableAudio } = useAudio();
  useEffect(() => {
    const handleInteraction = () => enableAudio();
    window.addEventListener('click', handleInteraction, { once: true });
    window.addEventListener('touchstart', handleInteraction, { once: true });
    window.addEventListener('keydown', handleInteraction, { once: true });
    return () => {
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
  }, [enableAudio]);
  return null;
};

// Bridge component to use hooks inside SceneProvider
// Handles dynamic meta tags + deep link auto-teleport
function DocumentMetaBridge({ web }) {
  useDocumentMeta(web);

  const { initialRoom, hasEntered, teleportTo } = useScene();
  const deeplinkHandled = useRef(false);

  // Deep linking: if user lands on e.g. /gallery, auto-teleport after scene loads
  useEffect(() => {
    if (initialRoom && hasEntered && !deeplinkHandled.current) {
      deeplinkHandled.current = true;
      // Small delay to let the corridor render first
      setTimeout(() => teleportTo(initialRoom), 300);
    }
  }, [initialRoom, hasEntered, teleportTo, deeplinkHandled]);

  return null;
}

function AppContent({ web, view, directVisit, openWeb, onReady }) {
  const [introDone, setIsLoaded] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const isLoaded = directVisit ? sceneReady : introDone;
  useEffect(() => { if (isLoaded) onReady(); }, [isLoaded, onReady]);
  const tourControls = useRef(null);
  const [startAtExit] = useState(() => directVisit || location.pathname + location.hash === SECOND_DOOR_URL);
  const [tourStep, setTourStep] = useState(startAtExit ? null : 0);

  // Use Performance Context
  const { settings, downgradeTier, tier } = usePerformance();

  const handleSceneReady = useCallback(() => {
    requestAnimationFrame(() => {
      setSceneReady(true);
    });
  }, []);

  return (
      <SceneProvider startAtExit={startAtExit}>
        <DocumentMetaBridge web={web} />
        <GlobalAudioEnabler />
        <div className="app">
          {/* Full screen 3D Canvas */}
          <div className="canvas-wrapper">
            <Canvas
              frameloop={isLoaded && web ? 'never' : 'always'}
              camera={{
                position: [0, 0.2, startAtExit ? SECOND_DOOR_Z : 28],
                fov: 60,
                near: 0.1,
                far: 150
              }}
              gl={{
                antialias: settings.antialias,
                alpha: false,
                powerPreference: settings.powerPreference,
                localClippingEnabled: true,
                failIfMajorPerformanceCaveat: true
              }}
              dpr={settings.dpr}
              shadows={settings.shadows}
            >
              <color attach="background" args={['#fafafa']} />
              <fog attach="fog" args={['#fafafa', 15, 50]} />

              {/* Only measure the live scene, after texture uploads and shader warm-up. */}
              {isLoaded && tier !== TIERS.LOW && (
                <PerformanceMonitor onDecline={downgradeTier} />
              )}

              {/* Advanced FPS & Performance Monitor */}
              {/* <Perf position="top-left" minimal={false} /> */}

              <Suspense fallback={null}>
                <Experience
                  web={web} view={view} openWeb={openWeb}
                  isLoaded={isLoaded}
                  onSceneReady={handleSceneReady}
                  tourControls={tourControls}
                  onTourStep={setTourStep}
                />
              </Suspense>
            </Canvas>
          </div>

          {/* Navigation UI - Hamburger, Map, Back, Audio */}
          {isLoaded && (
            <>
              <ClinicTour step={tourStep} controls={tourControls} />
              <NavigationUI touring={tourStep !== null} openWeb={openWeb} />
              <GlobalOverlay />
              <PaperTransition />
              <ScreenReaderOverlay />
            </>
          )}

          {/* 2D Preloader */}
          {!directVisit && !isLoaded && <Preloader ready={sceneReady} onComplete={() => setIsLoaded(true)} />}
        </div>
      </SceneProvider>
  );
}

import { AchievementsProvider } from './context/AchievementsContext';

export default function App(props) {
  return (
    <PerformanceProvider>
      <AudioProvider>
        <AchievementsProvider>
          <AppContent {...props} />
        </AchievementsProvider>
      </AudioProvider>
    </PerformanceProvider>
  );
}
