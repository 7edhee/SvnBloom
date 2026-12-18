import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Gift,
  Loader2,
  Palette,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AmbientChimesEngine } from './audio/ambientChimes.js';
import { CAMERA_PRESETS, FlowerCanvas } from './components/FlowerCanvas.jsx';
import { GiftShareModal } from './components/GiftShareModal.jsx';
import { GiftUnboxingOverlay } from './components/GiftUnboxingOverlay.jsx';
import { LanguageCodeWindow } from './components/LanguageCodeWindow.jsx';
import { StyleStudioBar } from './components/StyleStudioBar.jsx';
import { TextChangerBar } from './components/TextChangerBar.jsx';
import { LANGUAGES_120 } from './data/languages.js';
import { FLOWER_SPECIES_LIST } from './three/flowerBuilder.js';
import { FLOWER_PALETTES, deriveCustomPalette } from './three/flowerShader.js';
import { parseGiftFromUrl } from './utils/giftLink.js';
import { translateSentenceTo120 } from './utils/translateClient.js';

function hasInitialGiftUrl() {
  if (typeof window === 'undefined') return false;
  const p = new URLSearchParams(window.location.search);
  return Boolean(
    p.get('gift') ||
      p.get('f') ||
      p.get('p') ||
      p.get('c') ||
      p.get('fn') ||
      p.get('b') ||
      p.get('m') ||
      p.get('to') ||
      p.get('from') ||
      p.get('n') ||
      window.location.hash.startsWith('#g=')
  );
}

export default function App() {
  const [assembledCount, setAssembledCount] = useState(0);
  const [languagesCount, setLanguagesCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  const [species, setSpecies] = useState('rose');
  const [palette, setPalette] = useState(FLOWER_PALETTES[0]);
  const [fontId, setFontId] = useState('sans');
  const [bloom, setBloom] = useState(0.5);
  const [autoRotate, setAutoRotate] = useState(true);
  const [highlightLang, setHighlightLang] = useState(null);

  const [displayPhrase, setDisplayPhrase] = useState('I love you');
  const [languageEntries, setLanguageEntries] = useState(LANGUAGES_120);
  const [giftTo, setGiftTo] = useState('');
  const [giftFrom, setGiftFrom] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [showDedicationCard, setShowDedicationCard] = useState(true);
  const [loadingGiftTranslation, setLoadingGiftTranslation] = useState(false);
  const [giftLinkError, setGiftLinkError] = useState(null);
  const [unboxingPending, setUnboxingPending] = useState(() => hasInitialGiftUrl());

  const [cameraPreset, setCameraPreset] = useState({ id: 'full', seq: 0 });
  const [replaySeq, setReplaySeq] = useState(0);

  const [showCodeOverlay, setShowCodeOverlay] = useState(true);
  const [userPinnedCode, setUserPinnedCode] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [textChangerOpen, setTextChangerOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [chimesEnabled, setChimesEnabled] = useState(false);

  const flowerCanvasRef = useRef(null);
  const snapshotTimerRef = useRef(null);
  const autoCollapseTimerRef = useRef(null);
  const chimesRef = useRef(null);

  // Initialize chimes engine lazily and dispose on unmount
  useEffect(() => {
    const engine = new AmbientChimesEngine();
    chimesRef.current = engine;
    return () => {
      engine.dispose();
      if (snapshotTimerRef.current !== null) window.clearTimeout(snapshotTimerRef.current);
      if (autoCollapseTimerRef.current !== null) window.clearTimeout(autoCollapseTimerRef.current);
    };
  }, []);

  // Load personalized gift configuration from URL on initial mount
  useEffect(() => {
    let active = true;
    (async () => {
      const parsed = await parseGiftFromUrl();
      if (!active) return;

      if (!parsed.hasGiftParams) {
        setUnboxingPending(false);
        if (parsed.isCorrupted && parsed.error) {
          setGiftLinkError(parsed.error);
        }
        return;
      }

      if (parsed.species) setSpecies(parsed.species);
      if (parsed.paletteId === 'custom' && parsed.customHex) {
        setPalette(deriveCustomPalette(parsed.customHex));
      } else if (parsed.paletteId) {
        const found = FLOWER_PALETTES.find((p) => p.id === parsed.paletteId);
        if (found) setPalette(found);
      }
      if (parsed.fontId) setFontId(parsed.fontId);
      if (parsed.bloom !== undefined) setBloom(parsed.bloom);
      if (parsed.to) setGiftTo(parsed.to);
      if (parsed.from) setGiftFrom(parsed.from);
      if (parsed.note) setGiftNote(parsed.note);

      if (parsed.entries) {
        setLanguageEntries(parsed.entries);
        if (parsed.phrase) setDisplayPhrase(parsed.phrase);
      } else if (parsed.phrase && parsed.phrase.toLowerCase() !== 'i love you') {
        setDisplayPhrase(parsed.phrase);
        setLoadingGiftTranslation(true);
        try {
          const result = await translateSentenceTo120(parsed.phrase);
          if (active) {
            setLanguageEntries(result.entries);
          }
        } catch {
          // Keep fallback entries if translation endpoint is unreachable
        } finally {
          if (active) setLoadingGiftTranslation(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Auto-collapse code window gently ~1.4s after assembly finishes unless user interacted/pinned it
  useEffect(() => {
    if (autoCollapseTimerRef.current !== null) {
      window.clearTimeout(autoCollapseTimerRef.current);
      autoCollapseTimerRef.current = null;
    }

    if (isComplete && showCodeOverlay && !userPinnedCode) {
      autoCollapseTimerRef.current = window.setTimeout(() => {
        setShowCodeOverlay(false);
      }, 1400);
    }

    return () => {
      if (autoCollapseTimerRef.current !== null) {
        window.clearTimeout(autoCollapseTimerRef.current);
      }
    };
  }, [isComplete, showCodeOverlay, userPinnedCode]);

  const handleAssemblyProgress = useCallback((count, langs, complete, rawProgress) => {
    setAssembledCount(count);
    setLanguagesCount(langs);
    setIsComplete(complete);
    chimesRef.current?.triggerAssemblyPulse(rawProgress);
  }, []);

  // Keyboard shortcut 'H' to toggle Zen/Cinema mode
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleReplay = () => {
    setHighlightLang(null);
    setAssembledCount(0);
    setLanguagesCount(0);
    setIsComplete(false);
    setUserPinnedCode(false);
    setShowCodeOverlay(true);
    setCameraPreset({ id: 'full', seq: Date.now() });
    setReplaySeq((s) => s + 1);
  };

  const handleSelectSpecies = (nextSpecies) => {
    if (nextSpecies === species) return;
    setSpecies(nextSpecies);
    setHighlightLang(null);
    setAssembledCount(0);
    setLanguagesCount(0);
    setIsComplete(false);
    setUserPinnedCode(false);
    setShowCodeOverlay(true);

    // Pair species with its signature palette unless user picked a custom hex
    if (palette.id !== 'custom') {
      if (nextSpecies === 'sunflower') {
        const golden = FLOWER_PALETTES.find((p) => p.id === 'golden-amber');
        if (golden) setPalette(golden);
      } else if (palette.id === 'golden-amber') {
        setPalette(FLOWER_PALETTES[0]);
      }
    }
  };

  const handleSelectWord = useCallback((langIdx) => {
    setHighlightLang(langIdx);
    if (langIdx !== null) {
      setUserPinnedCode(true);
    }
  }, []);

  const toggleChimes = () => {
    const next = !chimesEnabled;
    setChimesEnabled(next);
    chimesRef.current?.setEnabled(next);
  };

  const handleUnboxGift = (withAudio) => {
    setUnboxingPending(false);
    setShowDedicationCard(true);
    if (withAudio) {
      setChimesEnabled(true);
      chimesRef.current?.setEnabled(true);
    }
    handleReplay();
  };

  const handleDownloadSnapshot = () => {
    const dataUrl = flowerCanvasRef.current?.captureSnapshot();
    if (!dataUrl) return;

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `flower-${species}-25000-${palette.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setSnapshotSaved(true);
    if (snapshotTimerRef.current !== null) {
      window.clearTimeout(snapshotTimerRef.current);
    }
    snapshotTimerRef.current = window.setTimeout(() => {
      setSnapshotSaved(false);
    }, 1600);
  };

  const speciesMeta = FLOWER_SPECIES_LIST.find((s) => s.id === species) || FLOWER_SPECIES_LIST[0];
  const inspectedEntry = highlightLang !== null ? languageEntries[highlightLang] : null;
  const hasDedication = Boolean(giftTo.trim() || giftFrom.trim() || giftNote.trim());

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black text-zinc-100 select-none">
      {/* Full-viewport 3D Three.js Scene */}
      <FlowerCanvas
        ref={flowerCanvasRef}
        species={species}
        palette={palette}
        fontId={fontId}
        bloom={bloom}
        autoRotate={autoRotate}
        highlightLang={highlightLang}
        languageEntries={languageEntries}
        cameraPreset={cameraPreset}
        replaySeq={replaySeq}
        paused={unboxingPending}
        onAssemblyProgress={handleAssemblyProgress}
        onSelectWord={handleSelectWord}
      />

      {/* Recipient Gift Unboxing Reveal Screen */}
      {unboxingPending && (
        <GiftUnboxingOverlay
          speciesLabel={speciesMeta.label}
          giftTo={giftTo}
          giftFrom={giftFrom}
          giftNote={giftNote}
          phrase={displayPhrase}
          accentHex={palette.swatch}
          onUnbox={handleUnboxGift}
        />
      )}

      {/* Minimal Top Center Title */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-10 flex flex-col items-center gap-2 pt-4 px-6">
        <div className="flex items-center gap-2 text-xs tracking-wide text-zinc-400 font-mono-code">
          <span>{speciesMeta.label.toLowerCase()}</span>
          <span aria-hidden="true">·</span>
          <span>three.js</span>
        </div>
        {giftLinkError && (
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 text-xs text-rose-200 bg-[#181014]/95 border border-rose-400/30 rounded-lg shadow-lg">
            <span>{giftLinkError}</span>
            <button
              type="button"
              onClick={() => setGiftLinkError(null)}
              aria-label="Dismiss gift link warning"
              className="p-0.5 text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* Top-Left Live Assembly Counter */}
      <aside
        aria-live="polite"
        className="pointer-events-none fixed top-11 left-5 sm:left-8 z-10 flex flex-col gap-0.5"
      >
        <div className="font-sans text-3xl sm:text-4xl font-semibold tracking-tight text-white tabular-nums">
          {assembledCount.toLocaleString()}
        </div>
        <button
          type="button"
          onClick={() => {
            setControlsCollapsed(false);
            setStyleOpen(false);
            setTextChangerOpen((v) => !v);
          }}
          title="Click to change sentence and auto-translate into 120 languages"
          className="pointer-events-auto group text-left text-xs sm:text-sm text-zinc-300 hover:text-white flex items-center gap-1.5 max-w-[260px] sm:max-w-md cursor-pointer transition-colors"
        >
          <span className="truncate">times &ldquo;{displayPhrase}&rdquo;</span>
          {loadingGiftTranslation ? (
            <Loader2 className="w-3.5 h-3.5 text-pink-300 animate-spin shrink-0" />
          ) : (
            <Pencil className="w-3 h-3 text-zinc-500 group-hover:text-pink-300 shrink-0 transition-colors" />
          )}
        </button>
        <div className="text-xs sm:text-sm text-zinc-400 tabular-nums">
          {inspectedEntry
            ? `${inspectedEntry.language} spotlight`
            : `${languagesCount} languages`}
        </div>
      </aside>

      {/* Top-Right Stack: Clicked 3D Word Inspector + Gift Dedication Card */}
      {!controlsCollapsed && (inspectedEntry || (hasDedication && showDedicationCard)) && (
        <div className="fixed top-11 right-5 sm:right-8 z-10 flex flex-col items-end gap-2.5 max-w-[275px] sm:max-w-xs">
          {inspectedEntry && (
            <aside className="w-full rounded-xl bg-[#111015]/95 border border-white/15 p-3.5 shadow-2xl space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-[11px] font-mono-code text-zinc-400 tabular-nums">
                  #{inspectedEntry.index} · {inspectedEntry.language}
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightLang(null)}
                  aria-label="Clear language spotlight"
                  className="p-0.5 text-zinc-500 hover:text-zinc-200 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-display text-lg text-white leading-snug break-words">
                {inspectedEntry.phrase}
              </p>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-zinc-400 truncate">
                  &ldquo;{displayPhrase}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTextChangerOpen(false);
                    setStyleOpen(false);
                    setShowCodeOverlay(true);
                    setUserPinnedCode(true);
                  }}
                  className="text-[11px] font-medium text-pink-300 hover:text-pink-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Show in Code
                </button>
              </div>
            </aside>
          )}

          {hasDedication && showDedicationCard && (
            <aside className="w-full rounded-xl bg-[#111015]/95 border border-white/12 p-3.5 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-medium text-pink-200">
                  {giftTo ? `For ${giftTo}` : 'A gift for you'}
                </div>
                <button
                  type="button"
                  onClick={() => setShowDedicationCard(false)}
                  aria-label="Dismiss dedication note"
                  className="p-0.5 text-zinc-500 hover:text-zinc-200 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {giftNote && (
                <p className="mt-1.5 font-display text-sm text-zinc-100 leading-snug">
                  &ldquo;{giftNote}&rdquo;
                </p>
              )}
              {giftFrom && (
                <div className="mt-2 text-[11px] text-zinc-400">
                  — {giftFrom}
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* Lower Center Panel: Text Changer, Style Studio, or 120-Language Code Inspector */}
      {!controlsCollapsed && textChangerOpen && (
        <div className="pointer-events-none fixed bottom-20 left-0 right-0 z-20 flex flex-col items-center px-4">
          <div className="pointer-events-auto">
            <TextChangerBar
              currentPhrase={displayPhrase}
              onApplyTranslation={(nextPhrase, nextEntries) => {
                setDisplayPhrase(nextPhrase);
                setLanguageEntries(nextEntries);
                handleReplay();
              }}
              onClose={() => setTextChangerOpen(false)}
            />
          </div>
        </div>
      )}

      {!controlsCollapsed && !textChangerOpen && styleOpen && (
        <div className="pointer-events-none fixed bottom-20 left-0 right-0 z-20 flex flex-col items-center px-4">
          <div className="pointer-events-auto">
            <StyleStudioBar
              palette={palette}
              fontId={fontId}
              bloom={bloom}
              onSelectPalette={setPalette}
              onSelectFont={setFontId}
              onChangeBloom={setBloom}
              onClose={() => setStyleOpen(false)}
            />
          </div>
        </div>
      )}

      {!controlsCollapsed && !textChangerOpen && !styleOpen && showCodeOverlay && (
        <div className="pointer-events-none fixed bottom-20 left-0 right-0 z-10 flex flex-col items-center px-4">
          <div className="pointer-events-auto">
            <LanguageCodeWindow
              entries={languageEntries}
              activeLanguagesCount={languagesCount}
              isComplete={isComplete}
              highlightLang={highlightLang}
              onSelectLanguage={handleSelectWord}
              onUserInteract={() => setUserPinnedCode(true)}
            />
          </div>
        </div>
      )}

      {/* Shareable Personalized Gift & 120-Language Translator Modal */}
      <GiftShareModal
        isOpen={giftModalOpen}
        onClose={() => setGiftModalOpen(false)}
        species={species}
        paletteId={palette.id}
        customHex={palette.customHex}
        fontId={fontId}
        bloom={bloom}
        currentPhrase={displayPhrase}
        currentEntries={languageEntries}
        giftTo={giftTo}
        giftFrom={giftFrom}
        giftNote={giftNote}
        onApplyGiftConfig={({ phrase, entries, to, from, note }) => {
          setDisplayPhrase(phrase);
          setLanguageEntries(entries);
          setGiftTo(to);
          setGiftFrom(from);
          setGiftNote(note);
          setShowDedicationCard(true);
          handleReplay();
        }}
        onPreviewUnboxing={() => setUnboxingPending(true)}
      />

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-zinc-300 hover:text-white bg-[#111015] border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          title="Press H to toggle controls"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <nav
            aria-label="3D Flower Controls"
            className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2 max-w-[96vw] px-3 py-2 rounded-xl bg-[#111015]/95 border border-white/10 shadow-2xl"
          >
            {/* Flower Species & Bouquet Selector */}
            <div className="flex items-center gap-0.5 bg-black/45 p-0.5 rounded-lg border border-white/[0.06] overflow-x-auto max-w-[90vw] sm:max-w-none">
              {FLOWER_SPECIES_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectSpecies(item.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    species === item.id
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <span className="hidden sm:inline-block h-4 w-px bg-white/10" aria-hidden="true" />

            {/* Replay & Auto-Orbit */}
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Replay 25,000-word assembly"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoRotate
                  ? 'bg-pink-500/20 text-pink-200 border border-pink-400/30'
                  : 'bg-white/[0.06] text-zinc-300 hover:text-white'
              }`}
              title="Toggle auto-orbit"
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">Orbit</span>
            </button>

            {/* Camera Presets */}
            <div className="hidden lg:flex items-center gap-0.5 bg-black/40 p-0.5 rounded-lg border border-white/[0.06]">
              {CAMERA_PRESETS.slice(0, 3).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCameraPreset({ id: preset.id, seq: Date.now() })}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset.id === preset.id
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <span className="hidden sm:inline-block h-4 w-px bg-white/10" aria-hidden="true" />

            {/* Style Studio Toggle (Custom Color Picker, Fonts & Bloom) */}
            <button
              type="button"
              onClick={() => {
                setTextChangerOpen(false);
                setStyleOpen((v) => !v);
              }}
              title="Customize petal colors, 3D font, and bloom openness"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                styleOpen
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'bg-white/[0.06] text-zinc-200 hover:text-white hover:bg-white/[0.12]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                style={{ backgroundColor: palette.swatch }}
              />
              <Palette className="w-3.5 h-3.5 hidden sm:inline" />
              <span>Style</span>
            </button>

            {/* Ambient Chimes Audio Toggle (Off until clicked) */}
            <button
              type="button"
              onClick={toggleChimes}
              title={chimesEnabled ? 'Mute ambient chimes' : 'Play ambient chimes'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chimesEnabled
                  ? 'bg-pink-500/20 text-pink-200 border border-pink-400/30'
                  : 'bg-white/[0.06] text-zinc-300 hover:text-white'
              }`}
            >
              {chimesEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">Chimes</span>
            </button>

            {/* Toggle Code Card */}
            <button
              type="button"
              onClick={() => {
                setTextChangerOpen(false);
                setStyleOpen(false);
                setShowCodeOverlay((v) => {
                  const next = !v;
                  setUserPinnedCode(next);
                  return next;
                });
              }}
              title="Show or hide 120-language code window"
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !textChangerOpen && !styleOpen && showCodeOverlay
                  ? 'bg-white/15 text-white'
                  : 'bg-white/[0.06] text-zinc-300 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Code</span>
            </button>

            {/* Change Sentence & Auto-Translate */}
            <button
              type="button"
              onClick={() => {
                setStyleOpen(false);
                setTextChangerOpen((v) => !v);
              }}
              title="Change sentence and auto-translate to 120 languages"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                textChangerOpen
                  ? 'bg-pink-500/25 text-pink-100 border border-pink-400/40'
                  : 'bg-white/[0.08] text-zinc-200 hover:text-white hover:bg-white/[0.14]'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Text</span>
            </button>

            {/* Share Personalized Gift Link */}
            <button
              type="button"
              onClick={() => {
                setTextChangerOpen(false);
                setStyleOpen(false);
                setGiftModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-pink-500 hover:bg-pink-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Share Gift</span>
            </button>

            {/* High-Res Snapshot Download */}
            <button
              type="button"
              onClick={handleDownloadSnapshot}
              title="Download high-resolution PNG snapshot"
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snapshotSaved
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                  : 'bg-white/[0.06] text-zinc-200 hover:text-white hover:bg-white/[0.12]'
              }`}
            >
              {snapshotSaved ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{snapshotSaved ? 'Saved' : 'PNG'}</span>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
