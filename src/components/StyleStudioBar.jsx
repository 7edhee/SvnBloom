import React from 'react';
import { Pipette, X } from 'lucide-react';
import { FLOWER_PALETTES, deriveCustomPalette } from '../three/flowerShader.js';
import { FLOWER_FONT_OPTIONS } from '../three/textAtlas.js';

const QUICK_CUSTOM_COLORS = ['#8b5cf6', '#38bdf8', '#fb7185', '#34d399'];

export const StyleStudioBar = ({
  palette,
  fontId,
  bloom,
  onSelectPalette,
  onSelectFont,
  onChangeBloom,
  onClose,
}) => {
  const customHex = palette.id === 'custom' && palette.customHex ? palette.customHex : palette.swatch;

  return (
    <div className="w-[min(560px,92vw)] rounded-xl bg-[#111015]/95 border border-white/15 p-3.5 shadow-2xl space-y-3 text-left">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-medium text-zinc-100">Style Studio</h3>
          <p className="text-[11px] text-zinc-400">
            Customize petal colors, 3D typography, and bloom openness.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close style studio"
          className="p-1 text-zinc-400 hover:text-white rounded-md hover:bg-white/[0.06] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Petal Color Presets + Custom Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-zinc-400 mr-1">Petals</span>
          {FLOWER_PALETTES.map((pal) => {
            const active = palette.id === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onSelectPalette(pal)}
                title={pal.name}
                aria-label={pal.name}
                className={`w-5 h-5 rounded-full transition-transform cursor-pointer shrink-0 ${
                  active
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111015] scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: pal.swatch }}
              />
            );
          })}

          <span className="h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

          {QUICK_CUSTOM_COLORS.map((hex) => {
            const active = palette.id === 'custom' && palette.customHex === hex;
            return (
              <button
                key={hex}
                type="button"
                onClick={() => onSelectPalette(deriveCustomPalette(hex))}
                title={`Custom ${hex}`}
                aria-label={`Select color ${hex}`}
                className={`w-4 h-4 rounded-full transition-transform cursor-pointer shrink-0 ${
                  active
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111015] scale-110'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>

        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-code text-zinc-200 bg-black/50 hover:bg-black/70 border border-white/15 rounded-lg cursor-pointer">
          <Pipette className="w-3 h-3 text-zinc-400" />
          <input
            type="color"
            value={customHex}
            onChange={(e) => onSelectPalette(deriveCustomPalette(e.target.value))}
            aria-label="Pick custom petal color"
            className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
          />
          <span className="uppercase">{customHex}</span>
        </label>
      </div>

      {/* 3D Font Style Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-400">Font</span>
        <div className="flex flex-wrap items-center gap-1 bg-black/45 p-0.5 rounded-lg border border-white/[0.06]">
          {FLOWER_FONT_OPTIONS.map((font) => (
            <button
              key={font.id}
              type="button"
              onClick={() => onSelectFont(font.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                fontId === font.id
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              style={{ fontFamily: font.family }}
            >
              {font.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bloom Openness Slider */}
      <label className="flex items-center justify-between gap-3 text-[11px] text-zinc-400 pt-0.5">
        <span>Bloom Openness</span>
        <div className="flex items-center gap-2 flex-1 max-w-[260px]">
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={bloom}
            onChange={(e) => onChangeBloom(parseFloat(e.target.value))}
            className="w-full accent-pink-400 cursor-pointer"
          />
          <span className="w-9 text-right font-mono-code tabular-nums text-zinc-300">
            {Math.round(bloom * 100)}%
          </span>
        </div>
      </label>
    </div>
  );
};
