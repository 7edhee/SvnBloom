import * as THREE from 'three';

export const FLOWER_PALETTES = [
  {
    id: '2am-rose',
    name: '2am Rose',
    swatch: '#d86c9a',
    petalDark: new THREE.Color('#48142b'),
    petalMid: new THREE.Color('#a33a69'),
    petalLight: new THREE.Color('#dc73a1'),
    petalRim: new THREE.Color('#f4accb'),
    stemDark: new THREE.Color('#275431'),
    stemLight: new THREE.Color('#66b073'),
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    swatch: '#dc3855',
    petalDark: new THREE.Color('#3d0814'),
    petalMid: new THREE.Color('#9e1b34'),
    petalLight: new THREE.Color('#df3b57'),
    petalRim: new THREE.Color('#ff8ea1'),
    stemDark: new THREE.Color('#214a2b'),
    stemLight: new THREE.Color('#5ca368'),
  },
  {
    id: 'moonlight-ivory',
    name: 'Moonlight Ivory',
    swatch: '#e8dfe6',
    petalDark: new THREE.Color('#3d3844'),
    petalMid: new THREE.Color('#998fa0'),
    petalLight: new THREE.Color('#ddd4e2'),
    petalRim: new THREE.Color('#ffffff'),
    stemDark: new THREE.Color('#2d5240'),
    stemLight: new THREE.Color('#73ab8b'),
  },
  {
    id: 'golden-amber',
    name: 'Golden Hour',
    swatch: '#f2b138',
    petalDark: new THREE.Color('#592b08'),
    petalMid: new THREE.Color('#cc721b'),
    petalLight: new THREE.Color('#f4b429'),
    petalRim: new THREE.Color('#ffe58f'),
    stemDark: new THREE.Color('#2c5228'),
    stemLight: new THREE.Color('#72a858'),
  },
];

export function deriveCustomPalette(rawHex) {
  const clean = /^#?[0-9a-fA-F]{6}$/.test(String(rawHex || '').trim())
    ? `#${String(rawHex).trim().replace('#', '').toLowerCase()}`
    : '#d86c9a';

  const base = new THREE.Color(clean);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const petalDark = new THREE.Color().setHSL(
    hsl.h,
    THREE.MathUtils.clamp(hsl.s * 1.15, 0.15, 0.95),
    THREE.MathUtils.clamp(hsl.l * 0.34, 0.08, 0.28)
  );
  const petalMid = new THREE.Color().setHSL(
    hsl.h,
    THREE.MathUtils.clamp(hsl.s * 1.05, 0.12, 0.92),
    THREE.MathUtils.clamp(hsl.l * 0.78, 0.26, 0.56)
  );
  const petalLight = base.clone();
  const petalRim = new THREE.Color().setHSL(
    hsl.h,
    THREE.MathUtils.clamp(hsl.s * 0.85, 0.1, 0.9),
    THREE.MathUtils.clamp(Math.max(hsl.l * 1.24, 0.74), 0.72, 0.94)
  );

  return {
    id: 'custom',
    name: 'Custom Color',
    swatch: clean,
    customHex: clean,
    petalDark,
    petalMid,
    petalLight,
    petalRim,
    stemDark: new THREE.Color('#244f2f'),
    stemLight: new THREE.Color('#62ad70'),
  };
}

export function createFlowerShaderMaterial(
  atlasTexture,
  cols,
  rows,
  aspectRatios,
  palette
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: atlasTexture },
      uCols: { value: cols },
      uRows: { value: rows },
      uAspectRatios: { value: aspectRatios },
      uTime: { value: 0 },
      uAssemble: { value: 0 },
      uBloom: { value: 0.5 },
      uHighlightLang: { value: -1 },
      uFocusDist: { value: 6.2 },
      uCenterMode: { value: 0 },
      uPetalDark: { value: palette.petalDark.clone() },
      uPetalMid: { value: palette.petalMid.clone() },
      uPetalLight: { value: palette.petalLight.clone() },
      uPetalRim: { value: palette.petalRim.clone() },
      uStemDark: { value: palette.stemDark.clone() },
      uStemLight: { value: palette.stemLight.clone() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aStartPos;
      attribute vec4 aStartQuat;
      attribute vec3 aTargetPos;
      attribute vec4 aTargetQuat;
      attribute vec4 aMeta;
      attribute vec3 aBotanical;

      uniform float uTime;
      uniform float uAssemble;
      uniform float uBloom;
      uniform float uCols;
      uniform float uRows;
      uniform float uAspectRatios[128];
      uniform float uHighlightLang;

      varying vec2 vAtlasUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vPartType;
      varying float vShade;
      varying float vPetalProgress;
      varying float vHighlight;
      varying float vFlyFade;

      vec3 rotateByQuat(vec3 v, vec4 q) {
        vec3 t = 2.0 * cross(q.xyz, v);
        return v + q.w * t + cross(q.xyz, t);
      }

      vec4 slerpQuat(vec4 q1, vec4 q2, float t) {
        float d = dot(q1, q2);
        vec4 target = d < 0.0 ? -q2 : q2;
        return normalize(mix(q1, target, t));
      }

      void main() {
        float langIdx = aMeta.x;
        float delay = aMeta.y;
        float baseScale = aMeta.z;
        float partType = aMeta.w;

        float span = 0.34;
        float rawT = clamp((uAssemble - delay * (1.0 - span)) / span, 0.0, 1.0);
        float t = 1.0 - pow(1.0 - rawT, 3.4);

        float isPetal = (partType > 0.5 && partType < 1.5) ? 1.0 : 0.0;
        float bloomOffset = (uBloom - 0.5) * 0.45 * isPetal * aBotanical.z * t;
        vec3 radialDir = vec3(cos(aBotanical.y), 0.15, sin(aBotanical.y));
        vec3 targetP = aTargetPos + radialDir * bloomOffset;

        float swayAmt = 0.024 * clamp((targetP.y + 2.2) / 4.0, 0.0, 1.0) * t;
        targetP.x += sin(uTime * 1.15 + targetP.y * 0.7) * swayAmt;
        targetP.z += cos(uTime * 0.95 + targetP.x * 0.8) * swayAmt * 0.7;

        float arc = sin(t * 3.14159265);
        float swirlAngle = (1.0 - t) * 2.1 + uTime * (1.0 - t) * 0.25;
        float cs = cos(swirlAngle);
        float sn = sin(swirlAngle);

        vec3 driftedStart = aStartPos;
        driftedStart.x += sin(uTime * 0.7 + aStartPos.y * 1.3) * 0.45 * (1.0 - t);
        driftedStart.y += cos(uTime * 0.6 + aStartPos.x * 0.9) * 0.25 * (1.0 - t);

        vec3 pos = mix(driftedStart, targetP, t);
        vec2 rotatedXZ = vec2(pos.x * cs - pos.z * sn, pos.x * sn + pos.z * cs);
        pos.x = mix(pos.x, rotatedXZ.x, arc * 0.35);
        pos.z = mix(pos.z, rotatedXZ.y, arc * 0.35);
        pos.y += arc * 0.35 * (isPetal > 0.5 ? 1.0 : -0.4);

        vec4 quat = slerpQuat(aStartQuat, aTargetQuat, t);

        int idx = int(clamp(langIdx, 0.0, 127.0));
        float ratio = uAspectRatios[idx];

        float isHighlighted = (uHighlightLang >= 0.0 && abs(langIdx - uHighlightLang) < 0.25) ? 1.0 : 0.0;
        float pulseScale = isHighlighted > 0.5 ? (1.35 + 0.15 * sin(uTime * 5.0)) : 1.0;

        float flightStretch = 1.0 + arc * 0.55 + (1.0 - t) * 0.28;
        vec3 localPos = position;
        localPos.x *= baseScale * (0.45 + ratio * 1.45) * flightStretch * pulseScale;
        localPos.y *= baseScale * 0.36 * pulseScale;

        vec3 worldOffset = rotateByQuat(localPos, quat);
        vec3 finalPos = pos + worldOffset;

        vec4 worldPos4 = modelMatrix * vec4(finalPos, 1.0);
        vWorldPos = worldPos4.xyz;

        vec3 normalLocal = vec3(0.0, 0.0, 1.0);
        vNormalWorld = normalize((modelMatrix * vec4(rotateByQuat(normalLocal, quat), 0.0)).xyz);

        float col = mod(langIdx, uCols);
        float row = floor(langIdx / uCols);
        float u = (col + uv.x) / uCols;
        float v = (row + (1.0 - uv.y)) / uRows;
        vAtlasUv = vec2(u, v);

        vPartType = partType;
        vShade = aBotanical.x;
        vPetalProgress = aBotanical.z;
        vHighlight = isHighlighted;
        vFlyFade = mix(0.65, 1.0, t);

        gl_Position = projectionMatrix * viewMatrix * worldPos4;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHighlightLang;
      uniform float uFocusDist;
      uniform float uCenterMode;
      uniform vec3 uPetalDark;
      uniform vec3 uPetalMid;
      uniform vec3 uPetalLight;
      uniform vec3 uPetalRim;
      uniform vec3 uStemDark;
      uniform vec3 uStemLight;

      varying vec2 vAtlasUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vPartType;
      varying float vShade;
      varying float vPetalProgress;
      varying float vHighlight;
      varying float vFlyFade;

      void main() {
        vec4 tex = texture2D(uMap, vAtlasUv);

        float camDist = length(cameraPosition - vWorldPos);
        float coc = clamp(abs(camDist - uFocusDist) / max(1.6, uFocusDist * 0.72), 0.0, 1.0);
        float alphaCutoff = mix(0.26, 0.34, coc);
        if (tex.a < alphaCutoff) {
          discard;
        }

        vec3 n = normalize(vNormalWorld);
        vec3 keyDir = normalize(vec3(0.55, 0.8, 0.65));
        vec3 rimDir = normalize(vec3(-0.6, 0.45, -0.7));

        float nDotKey = abs(dot(n, keyDir));
        float wrapLight = clamp(nDotKey * 0.72 + 0.28, 0.0, 1.0);
        float rimLight = pow(1.0 - abs(dot(n, vec3(0.0, 0.0, 1.0))), 2.2) * 0.42;
        float backRim = pow(max(0.0, abs(dot(n, rimDir))), 3.0) * 0.25;

        vec3 baseColor;
        if (vPartType > 1.5) {
          if (uCenterMode > 0.5) {
            vec3 discDark = vec3(0.18, 0.09, 0.04);
            vec3 discMid = vec3(0.45, 0.24, 0.07);
            vec3 discRim = vec3(0.86, 0.58, 0.16);
            baseColor = mix(discDark, discMid, smoothstep(0.0, 0.65, vShade));
            baseColor = mix(baseColor, discRim, smoothstep(0.65, 1.0, vShade));
            baseColor *= (0.64 + 0.52 * wrapLight);
          } else {
            vec3 podDark = vec3(0.48, 0.34, 0.08);
            vec3 podLight = vec3(0.95, 0.82, 0.36);
            baseColor = mix(podDark, podLight, vShade);
            baseColor *= (0.68 + 0.46 * wrapLight);
          }
        } else if (vPartType > 0.5) {
          float t1 = smoothstep(0.0, 0.45, vShade);
          float t2 = smoothstep(0.45, 0.85, vShade);
          float t3 = smoothstep(0.82, 1.0, vShade);

          baseColor = mix(uPetalDark, uPetalMid, t1);
          baseColor = mix(baseColor, uPetalLight, t2);
          baseColor = mix(baseColor, uPetalRim, t3 * 0.75);

          baseColor *= (0.58 + 0.56 * wrapLight);
          baseColor += uPetalRim * (rimLight + backRim) * vShade;
        } else {
          baseColor = mix(uStemDark, uStemLight, vShade);
          baseColor *= (0.62 + 0.55 * wrapLight);
          baseColor += uStemLight * rimLight * 0.35;
        }

        float dofDim = mix(1.0, 0.78, coc * coc);
        baseColor *= dofDim;

        if (uHighlightLang >= 0.0) {
          if (vHighlight > 0.5) {
            baseColor = mix(baseColor, vec3(1.0, 0.94, 0.97), 0.72);
          } else {
            baseColor *= 0.32;
          }
        }

        baseColor *= vFlyFade;
        gl_FragColor = vec4(baseColor, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    depthTest: true,
  });
}
