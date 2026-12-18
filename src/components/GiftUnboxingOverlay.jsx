import React, { useState } from 'react';
import { Gift, Volume2, VolumeX } from 'lucide-react';

export const GiftUnboxingOverlay = ({
  speciesLabel,
  giftTo,
  giftFrom,
  giftNote,
  phrase,
  accentHex,
  onUnbox,
}) => {
  const [withAudio, setWithAudio] = useState(true);
  const [opening, setOpening] = useState(false);

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => {
      onUnbox(withAudio);
    }, 240);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black p-6 transition-opacity duration-300 ${
        opening ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0e0d12] border border-white/12 p-7 text-center shadow-2xl space-y-5">
        {/* Minimal Botanical Wax-Seal Emblem */}
        <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center border border-white/12 bg-black/60">
          <Gift className="w-6 h-6" style={{ color: accentHex }} />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-mono-code text-zinc-400">
            {speciesLabel} · 25,000 words · 120 languages
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {giftTo ? `For ${giftTo}` : 'A blooming gift for you'}
          </h1>
          {giftFrom && (
            <p className="text-xs text-zinc-400">
              Sent by <span className="text-zinc-200">{giftFrom}</span>
            </p>
          )}
        </div>

        <div className="rounded-xl bg-black/50 border border-white/[0.07] px-4 py-3.5 space-y-1.5">
          <p className="font-display text-base text-zinc-100 leading-relaxed">
            &ldquo;{giftNote || phrase}&rdquo;
          </p>
          {giftNote && phrase.toLowerCase() !== 'i love you' && (
            <p className="text-[11px] text-zinc-400 font-mono-code">
              Sculpted from &ldquo;{phrase}&rdquo;
            </p>
          )}
        </div>

        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={handleOpen}
            className="w-full py-3 px-5 text-sm font-medium text-white rounded-xl transition-transform active:scale-[0.99] cursor-pointer shadow-lg"
            style={{ backgroundColor: accentHex }}
          >
            Unbox &amp; Bloom
          </button>

          <button
            type="button"
            onClick={() => setWithAudio((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            {withAudio ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>
              {withAudio ? 'Ambient chimes on unbox' : 'Start muted'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
