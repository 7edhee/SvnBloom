import * as THREE from 'three';

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1) {
    return [text.trim()];
  }

  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth || lines.length >= maxLines - 1) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export const FLOWER_FONT_OPTIONS = [
  {
    id: 'sans',
    label: 'Modern Sans',
    family: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", sans-serif',
    weight: 600,
    fontScale: 1.0,
  },
  {
    id: 'serif',
    label: 'Editorial Serif',
    family: '"Fraunces", "Cormorant Garamond", Georgia, "Noto Serif", serif',
    weight: 600,
    fontScale: 1.02,
  },
  {
    id: 'script',
    label: 'Handwritten',
    family: '"Caveat", "Fraunces", cursive, "Plus Jakarta Sans", sans-serif',
    weight: 600,
    fontScale: 1.18,
  },
  {
    id: 'mono',
    label: 'Code Mono',
    family: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    weight: 500,
    fontScale: 0.9,
  },
];

export function createPhraseAtlas(entries, maxTextureSize, maxAnisotropy, fontId = 'sans') {
  const cols = 8;
  const rows = 16; // 128 cells for 120 languages
  const atlasSize = maxTextureSize >= 4096 ? 4096 : 2048;
  const cellW = atlasSize / cols;
  const cellH = atlasSize / rows;

  const fontOption = FLOWER_FONT_OPTIONS.find((f) => f.id === fontId) || FLOWER_FONT_OPTIONS[0];
  const fontStack = fontOption.family;
  const fontWeight = fontOption.weight;
  const fontScale = fontOption.fontScale;

  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;
  const ctx = canvas.getContext('2d', { alpha: true });

  const aspectRatios = new Float32Array(128);
  aspectRatios.fill(1.0);

  if (ctx) {
    ctx.clearRect(0, 0, atlasSize, atlasSize);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';

    const baseFontSize = Math.round(cellH * 0.44 * fontScale);
    const minSingleLineFont = Math.round(cellH * 0.24 * fontScale);
    const minFontSize = Math.round(cellH * 0.11);
    const maxDrawWidth = cellW * 0.88;

    for (let i = 0; i < entries.length && i < cols * rows; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = col * cellW + cellW * 0.5;
      const cy = row * cellH + cellH * 0.5;

      const text = String(entries[i]?.phrase || '').trim();
      let fontSize = baseFontSize;
      ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;

      let measured = ctx.measureText(text).width;
      let lines = [text];

      if (measured > maxDrawWidth && measured > 0) {
        const fittedSingle = Math.floor((fontSize * maxDrawWidth) / measured);
        if (fittedSingle >= minSingleLineFont || !text.includes(' ')) {
          fontSize = Math.max(minFontSize, fittedSingle);
          ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
          measured = ctx.measureText(text).width;
        } else {
          // Wrap longer sentences onto 2-3 balanced lines so they stay crisp on petals
          fontSize = Math.round(cellH * 0.25 * fontScale);
          ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
          lines = wrapLines(ctx, text, maxDrawWidth, text.length > 56 ? 3 : 2);
          let maxLineWidth = Math.max(...lines.map((l) => ctx.measureText(l).width));

          if (maxLineWidth > maxDrawWidth && maxLineWidth > 0) {
            fontSize = Math.max(
              minFontSize,
              Math.floor((fontSize * maxDrawWidth) / maxLineWidth)
            );
            ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
            maxLineWidth = Math.max(...lines.map((l) => ctx.measureText(l).width));
          }
          measured = maxLineWidth;
        }
      }

      const fillRatio = THREE.MathUtils.clamp(measured / cellW, 0.28, 0.94);
      aspectRatios[i] = fillRatio;

      if (lines.length === 1) {
        ctx.fillText(lines[0], cx, cy, maxDrawWidth);
      } else {
        const lineHeight = fontSize * 1.18;
        const startY = cy - ((lines.length - 1) * lineHeight) * 0.5;
        for (let li = 0; li < lines.length; li++) {
          ctx.fillText(lines[li], cx, startY + li * lineHeight, maxDrawWidth);
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  return {
    texture,
    cols,
    rows,
    aspectRatios,
  };
}
