import * as THREE from 'three';
import { TOTAL_PHRASE_INSTANCES } from '../data/languages.js';

export const FLOWER_SPECIES_LIST = [
  { id: 'rose', label: 'Rose' },
  { id: 'lotus', label: 'Lotus' },
  { id: 'tulip', label: 'Tulip' },
  { id: 'cherry', label: 'Sakura' },
  { id: 'sunflower', label: 'Sunflower' },
  { id: 'bouquet', label: 'Bouquet' },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _tangentU = new THREE.Vector3();
const _tangentV = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _rotMatrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pU1 = new THREE.Vector3();
const _pU0 = new THREE.Vector3();
const _pV1 = new THREE.Vector3();
const _pV0 = new THREE.Vector3();

function evalRosePetalPoint(spec, u, v, outPos) {
  const widthEnvelope = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92);
  const w = spec.width * (0.2 + 0.85 * widthEnvelope);
  const localX = u * w;

  const ruffle =
    Math.sin(u * 8.5 + spec.seed) * 0.045 * Math.pow(v, 2.0) * (0.5 + 0.5 * spec.ringNorm) +
    Math.cos(u * 5.0 - spec.seed * 0.7) * 0.025 * Math.pow(v, 2.5);
  const localY = v * spec.height + ruffle * spec.height;

  const cup = -(u * u) * spec.cupDepth * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));
  const tilt = spec.tiltAngle * Math.pow(v, 0.85) + spec.curlTip * Math.pow(v, 2.8);
  const rBase = spec.baseRadius + Math.sin(v * Math.PI * 0.65) * tilt * 0.82;
  const rFinal = rBase - cup;

  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);

  const x = rFinal * cosA + localX * -sinA;
  const z = rFinal * sinA + localX * cosA;
  const y =
    0.42 +
    spec.yOffset +
    localY * (1.0 - 0.16 * spec.ringNorm * v) -
    Math.pow(v, 2.4) * spec.curlTip * 0.25;

  outPos.set(x, y, z);
}

function evalLotusPetalPoint(spec, u, v, outPos) {
  const widthEnvelope = Math.sin(Math.pow(v, 0.65) * Math.PI) * (1.0 - 0.25 * Math.pow(v, 3.0));
  const w = spec.width * (0.12 + 0.92 * widthEnvelope);
  const localX = u * w;

  const keel = (1.0 - u * u) * 0.16 * Math.sin(v * Math.PI);
  const rArch = spec.baseRadius + Math.sin(v * Math.PI * 0.56) * spec.tiltAngle * 1.12;
  const rFinal = rArch + keel * 0.45 - u * u * spec.cupDepth;

  const yLift =
    0.45 +
    spec.yOffset +
    v * spec.height * (1.0 - 0.34 * spec.ringNorm * Math.pow(v, 1.3)) +
    Math.pow(v, 2.4) * spec.curlTip * 0.15;

  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);

  outPos.set(
    rFinal * cosA + localX * -sinA,
    yLift,
    rFinal * sinA + localX * cosA
  );
}

function evalTulipPetalPoint(spec, u, v, outPos) {
  // Tulip petals swell smoothly at the belly and curve gently inward near the tip
  const belly = Math.sin(Math.pow(v, 0.62) * Math.PI * 0.94);
  const w = spec.width * (0.18 + 0.88 * belly);
  const localX = u * w;

  const bowlRadial =
    spec.baseRadius +
    Math.sin(v * Math.PI * 0.72) * spec.tiltAngle -
    Math.pow(v, 2.2) * spec.incurve;
  const cup = -(u * u) * spec.cupDepth * (0.4 + 0.6 * Math.sin(v * Math.PI));
  const rFinal = bowlRadial - cup;

  const y = 0.36 + spec.yOffset + v * spec.height * (1.0 - 0.08 * Math.pow(u, 2));

  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);

  outPos.set(
    rFinal * cosA + localX * -sinA,
    y,
    rFinal * sinA + localX * cosA
  );
}

function evalSakuraPetalPoint(spec, u, v, outPos) {
  // Classic sakura petal: narrow base, rounded sides, gentle V-notch at tip (v -> 1, u -> 0)
  const notch = 1.0 - 0.16 * Math.exp(-u * u * 16.0) * Math.pow(v, 3.0);
  const widthEnvelope = Math.sin(Math.pow(v, 0.58) * Math.PI * 0.9) * (0.35 + 0.65 * v);
  const w = spec.width * widthEnvelope;
  const localX = u * w;

  const vEff = v * notch;
  const rArch = spec.baseRadius + vEff * spec.height * Math.cos(spec.pitchAngle);
  const cup = (1.0 - u * u) * 0.04 * Math.sin(v * Math.PI);
  const y = 0.04 + vEff * spec.height * Math.sin(spec.pitchAngle) - Math.pow(v, 2.2) * 0.08 - cup;

  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);

  outPos.set(
    rArch * cosA + localX * -sinA,
    y,
    rArch * sinA + localX * cosA
  );
}

function evalPetalFrame(evalFn, spec, u, v, outPos, outQuat) {
  const eps = 0.015;
  evalFn(spec, u, v, outPos);

  evalFn(spec, Math.min(1, u + eps), v, _pU1);
  evalFn(spec, Math.max(-1, u - eps), v, _pU0);
  evalFn(spec, u, Math.min(1, v + eps), _pV1);
  evalFn(spec, u, Math.max(0, v - eps), _pV0);

  _tangentU.subVectors(_pU1, _pU0).normalize();
  _tangentV.subVectors(_pV1, _pV0).normalize();
  _normal.crossVectors(_tangentU, _tangentV).normalize();
  _tangentV.crossVectors(_normal, _tangentU).normalize();

  _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
  outQuat.setFromRotationMatrix(_rotMatrix);
}

export function buildFlowerGeometry(species = 'rose') {
  const seedMap = {
    rose: 20260200,
    lotus: 20260404,
    tulip: 20260512,
    cherry: 20260621,
    sunflower: 20260808,
    bouquet: 20260918,
  };
  const rand = mulberry32(seedMap[species] || 20260200);
  const count = TOTAL_PHRASE_INSTANCES;

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = baseQuad.index;
  geometry.attributes.position = baseQuad.attributes.position;
  geometry.attributes.uv = baseQuad.attributes.uv;
  geometry.instanceCount = count;

  const aStartPos = new Float32Array(count * 3);
  const aStartQuat = new Float32Array(count * 4);
  const aTargetPos = new Float32Array(count * 3);
  const aTargetQuat = new Float32Array(count * 4);
  const aMeta = new Float32Array(count * 4);
  const aBotanical = new Float32Array(count * 3);

  let cursor = 0;

  const writeInstance = (
    idx,
    pos,
    quat,
    langIndex,
    delay,
    baseScale,
    partType,
    shade,
    radialAngle,
    petalProgress
  ) => {
    if (idx >= count) return;
    aTargetPos[idx * 3] = pos.x;
    aTargetPos[idx * 3 + 1] = pos.y;
    aTargetPos[idx * 3 + 2] = pos.z;

    aTargetQuat[idx * 4] = quat.x;
    aTargetQuat[idx * 4 + 1] = quat.y;
    aTargetQuat[idx * 4 + 2] = quat.z;
    aTargetQuat[idx * 4 + 3] = quat.w;

    const spreadAngle = rand() * Math.PI * 2;
    const spreadR = 2.2 + Math.pow(rand(), 0.7) * 6.8;
    aStartPos[idx * 3] = Math.cos(spreadAngle) * spreadR * 1.35 + (rand() - 0.5) * 2.5;
    aStartPos[idx * 3 + 1] = (rand() - 0.45) * 6.4;
    aStartPos[idx * 3 + 2] = Math.sin(spreadAngle) * spreadR * 0.85 + (rand() - 0.5) * 2.2;

    const startEuler = new THREE.Euler(
      (rand() - 0.5) * 0.6,
      (rand() - 0.5) * 1.2,
      (rand() - 0.5) * 0.35
    );
    _quat.setFromEuler(startEuler);
    aStartQuat[idx * 4] = _quat.x;
    aStartQuat[idx * 4 + 1] = _quat.y;
    aStartQuat[idx * 4 + 2] = _quat.z;
    aStartQuat[idx * 4 + 3] = _quat.w;

    aMeta[idx * 4] = langIndex;
    aMeta[idx * 4 + 1] = delay;
    aMeta[idx * 4 + 2] = baseScale;
    aMeta[idx * 4 + 3] = partType;

    aBotanical[idx * 3] = shade;
    aBotanical[idx * 3 + 1] = radialAngle;
    aBotanical[idx * 3 + 2] = petalProgress;
  };

  const applyTransform = (pos, quat, offset, orient, scaleFactor) => {
    if (scaleFactor !== 1) pos.multiplyScalar(scaleFactor);
    if (orient) {
      pos.applyQuaternion(orient);
      quat.premultiply(orient);
    }
    if (offset) pos.add(offset);
  };

  const populateStem = (stemCurve, stemCount, baseThick, taperThick, scaleBoost = 1) => {
    const stemPt = new THREE.Vector3();
    const stemTan = new THREE.Vector3();
    for (let i = 0; i < stemCount; i++) {
      const t = rand();
      stemCurve.getPoint(t, stemPt);
      stemCurve.getTangent(t, stemTan).normalize();

      const angle = rand() * Math.PI * 2;
      const receptacleBulge = t > 0.84 ? Math.sin(((t - 0.84) / 0.16) * Math.PI) * 0.18 : 0;
      const baseRadius = baseThick + (1.0 - t) * taperThick + receptacleBulge;
      const radius = baseRadius + (rand() - 0.5) * 0.022;

      const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const binorm = new THREE.Vector3().crossVectors(stemTan, radial).normalize();
      const norm = new THREE.Vector3().crossVectors(binorm, stemTan).normalize();

      _pos.copy(stemPt).addScaledVector(norm, radius);
      _rotMatrix.makeBasis(binorm, stemTan, norm);
      _quat.setFromRotationMatrix(_rotMatrix);

      const langIndex = Math.floor(rand() * 120);
      const delay = THREE.MathUtils.clamp(t * 0.25 + rand() * 0.25, 0, 1);
      const shade = THREE.MathUtils.clamp(
        0.22 + 0.55 * (Math.cos(angle) * 0.5 + 0.5) + t * 0.15,
        0,
        1
      );
      writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.082 * scaleBoost, 0.0, shade, angle, t);
    }
  };

  const appendRoseHead = (petalCount, calyxCount, offset, orient, scaleFactor) => {
    const petalSpecs = [];
    const rings = [
      { count: 5, ringNorm: 0.08, baseR: 0.14, h: 1.15, w: 0.34, tilt: 0.18, cup: 0.22, curl: 0.08, yOff: 0.24 },
      { count: 6, ringNorm: 0.26, baseR: 0.24, h: 1.32, w: 0.48, tilt: 0.36, cup: 0.28, curl: 0.16, yOff: 0.18 },
      { count: 7, ringNorm: 0.48, baseR: 0.36, h: 1.48, w: 0.62, tilt: 0.62, cup: 0.34, curl: 0.24, yOff: 0.11 },
      { count: 7, ringNorm: 0.72, baseR: 0.48, h: 1.58, w: 0.74, tilt: 0.92, cup: 0.38, curl: 0.34, yOff: 0.05 },
      { count: 7, ringNorm: 0.96, baseR: 0.56, h: 1.55, w: 0.82, tilt: 1.24, cup: 0.34, curl: 0.48, yOff: 0.0 },
    ];

    const goldenAngle = 2.39996323;
    let petalIdxGlobal = 0;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      for (let k = 0; k < ring.count; k++) {
        const azimuth =
          (k / ring.count) * Math.PI * 2 +
          r * 0.47 +
          (rand() - 0.5) * 0.12 +
          petalIdxGlobal * 0.03 * goldenAngle;
        petalSpecs.push({
          azimuth,
          ringNorm: ring.ringNorm,
          baseRadius: ring.baseR + (rand() - 0.5) * 0.03,
          height: ring.h + (rand() - 0.5) * 0.1,
          width: ring.w + (rand() - 0.5) * 0.06,
          tiltAngle: ring.tilt + (rand() - 0.5) * 0.08,
          cupDepth: ring.cup,
          curlTip: ring.curl + (rand() - 0.5) * 0.06,
          seed: rand() * Math.PI * 2,
          yOffset: ring.yOff + (rand() - 0.5) * 0.04,
        });
        petalIdxGlobal++;
      }
    }

    const weights = petalSpecs.map((s) => 0.65 + s.ringNorm * 0.85);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    let petalRemaining = petalCount;
    for (let p = 0; p < petalSpecs.length; p++) {
      const spec = petalSpecs[p];
      const pCount =
        p === petalSpecs.length - 1
          ? petalRemaining
          : Math.round((weights[p] / totalWeight) * petalCount);
      petalRemaining -= pCount;

      const numRows = Math.max(14, Math.round(Math.sqrt(pCount * 1.35)));
      for (let i = 0; i < pCount; i++) {
        const rowIdx = i % numRows;
        const v = THREE.MathUtils.clamp((rowIdx + 0.25 + rand() * 0.55) / numRows, 0.04, 0.99);
        const uRaw = rand() * 2 - 1;
        const u = Math.sign(uRaw) * Math.pow(Math.abs(uRaw), 0.92);

        evalPetalFrame(evalRosePetalPoint, spec, u, v, _pos, _quat);
        _normal.set(0, 0, 1).applyQuaternion(_quat);
        _pos.addScaledVector(_normal, (rand() - 0.5) * 0.018);

        applyTransform(_pos, _quat, offset, orient, scaleFactor);

        const langIndex = Math.floor(rand() * 120);
        const delay = THREE.MathUtils.clamp(
          0.15 + spec.ringNorm * 0.45 + v * 0.25 + rand() * 0.15,
          0,
          1
        );
        const baseScale = (0.072 + (1.0 - v * 0.15) * 0.022 + spec.ringNorm * 0.012) * Math.max(0.84, scaleFactor);
        const edgeGlow = Math.pow(Math.abs(u), 1.4) * 0.18 + Math.pow(v, 1.3) * 0.52;
        const shade = THREE.MathUtils.clamp(
          0.12 + spec.ringNorm * 0.34 + edgeGlow + (rand() - 0.5) * 0.08,
          0.05,
          1.0
        );

        writeInstance(cursor++, _pos, _quat, langIndex, delay, baseScale, 1.0, shade, spec.azimuth, v);
      }
    }

    for (let i = 0; i < calyxCount; i++) {
      const sepalIdx = i % 5;
      const azimuth = (sepalIdx / 5) * Math.PI * 2 + 0.3;
      const v = rand();
      const u = (rand() * 2 - 1) * (1.0 - v * 0.88);
      const r = 0.16 + v * 0.55;
      const y = 0.38 - Math.pow(v, 1.6) * 0.28 + Math.sin(v * Math.PI) * 0.08;
      const cosA = Math.cos(azimuth);
      const sinA = Math.sin(azimuth);

      _pos.set(r * cosA + u * 0.21 * -sinA, y, r * sinA + u * 0.21 * cosA);
      _tangentU.set(-sinA, 0, cosA).normalize();
      _tangentV.set(cosA * 0.7, -0.45 * v + 0.2, sinA * 0.7).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _tangentV.crossVectors(_normal, _tangentU).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);

      applyTransform(_pos, _quat, offset, orient, scaleFactor);

      const langIndex = Math.floor(rand() * 120);
      const delay = THREE.MathUtils.clamp(0.08 + rand() * 0.35, 0, 1);
      const shade = THREE.MathUtils.clamp(0.25 + v * 0.65 + (rand() - 0.5) * 0.1, 0, 1);
      writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.082 * Math.max(0.84, scaleFactor), 0.0, shade, azimuth, v);
    }
  };

  const appendLotusHead = (podCount, petalCount, offset, orient, scaleFactor) => {
    for (let i = 0; i < podCount; i++) {
      const isTop = i < podCount * 0.55;
      const angle = rand() * Math.PI * 2;
      if (isTop) {
        const r = Math.sqrt(rand()) * 0.34;
        const dome = (1 - (r / 0.34) * (r / 0.34)) * 0.06;
        _pos.set(Math.cos(angle) * r, 0.96 + dome, Math.sin(angle) * r);
        _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
        _tangentV.set(Math.cos(angle), 0.1, Math.sin(angle)).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);
        applyTransform(_pos, _quat, offset, orient, scaleFactor);
        const shade = THREE.MathUtils.clamp(0.5 + (r / 0.34) * 0.45 + (rand() - 0.5) * 0.15, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.15 + rand() * 0.25, 0.064 * Math.max(0.84, scaleFactor), 2.0, shade, angle, 0.2);
      } else {
        const t = rand();
        const r = 0.14 + t * 0.21;
        const y = 0.46 + t * 0.5;
        _pos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
        _tangentV.set(Math.cos(angle) * 0.35, 0.94, Math.sin(angle) * 0.35).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);
        applyTransform(_pos, _quat, offset, orient, scaleFactor);
        const shade = THREE.MathUtils.clamp(0.25 + t * 0.65, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.15 + rand() * 0.25, 0.064 * Math.max(0.84, scaleFactor), 2.0, shade, angle, t);
      }
    }

    const lotusTiers = [
      { count: 8, ringNorm: 0.15, baseR: 0.28, h: 1.18, w: 0.36, tilt: 0.32, cup: 0.14, curl: 0.32, yOff: 0.06 },
      { count: 10, ringNorm: 0.44, baseR: 0.36, h: 1.38, w: 0.46, tilt: 0.72, cup: 0.18, curl: 0.22, yOff: 0.02 },
      { count: 11, ringNorm: 0.72, baseR: 0.44, h: 1.52, w: 0.52, tilt: 1.12, cup: 0.20, curl: 0.12, yOff: -0.02 },
      { count: 11, ringNorm: 0.96, baseR: 0.48, h: 1.56, w: 0.54, tilt: 1.48, cup: 0.18, curl: 0.04, yOff: -0.06 },
    ];
    const lotusPetals = [];
    for (let r = 0; r < lotusTiers.length; r++) {
      const tier = lotusTiers[r];
      for (let k = 0; k < tier.count; k++) {
        const azimuth = ((k + (r % 2) * 0.5) / tier.count) * Math.PI * 2 + r * 0.12;
        lotusPetals.push({
          azimuth,
          ringNorm: tier.ringNorm,
          baseRadius: tier.baseR,
          height: tier.h + (rand() - 0.5) * 0.06,
          width: tier.w,
          tiltAngle: tier.tilt,
          cupDepth: tier.cup,
          curlTip: tier.curl,
          seed: rand() * Math.PI * 2,
          yOffset: tier.yOff,
        });
      }
    }

    const weights = lotusPetals.map((s) => 0.75 + s.ringNorm * 0.65);
    const totalW = weights.reduce((a, b) => a + b, 0);
    let rem = petalCount;

    for (let p = 0; p < lotusPetals.length; p++) {
      const spec = lotusPetals[p];
      const pCount = p === lotusPetals.length - 1 ? rem : Math.round((weights[p] / totalW) * petalCount);
      rem -= pCount;
      const numRows = Math.max(12, Math.round(Math.sqrt(pCount * 1.4)));
      for (let i = 0; i < pCount; i++) {
        const rowIdx = i % numRows;
        const v = THREE.MathUtils.clamp((rowIdx + 0.2 + rand() * 0.6) / numRows, 0.03, 0.99);
        const u = rand() * 2 - 1;
        evalPetalFrame(evalLotusPetalPoint, spec, u, v, _pos, _quat);
        _normal.set(0, 0, 1).applyQuaternion(_quat);
        _pos.addScaledVector(_normal, (rand() - 0.5) * 0.014);
        applyTransform(_pos, _quat, offset, orient, scaleFactor);

        const langIndex = Math.floor(rand() * 120);
        const delay = THREE.MathUtils.clamp(0.18 + spec.ringNorm * 0.42 + v * 0.25 + rand() * 0.15, 0, 1);
        const shade = THREE.MathUtils.clamp(0.18 + spec.ringNorm * 0.28 + Math.pow(v, 1.25) * 0.52, 0.05, 1.0);
        writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.076 * Math.max(0.84, scaleFactor), 1.0, shade, spec.azimuth, v);
      }
    }
  };

  const appendTulipHead = (petalCount, stamenCount, calyxCount, offset, orient, scaleFactor) => {
    // Inner glowing stamen & pistil cluster
    for (let i = 0; i < stamenCount; i++) {
      const f = i % 7;
      const isCenter = f === 0;
      const angle = (f / 6) * Math.PI * 2;
      const t = rand();
      const r = isCenter ? rand() * 0.05 : 0.14 + Math.sin(t * 1.4) * 0.06;
      const y = 0.52 + t * (isCenter ? 0.62 : 0.55);
      _pos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
      _tangentV.set(Math.cos(angle) * 0.15, 0.98, Math.sin(angle) * 0.15).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);
      applyTransform(_pos, _quat, offset, orient, scaleFactor);
      const shade = THREE.MathUtils.clamp(0.25 + t * 0.72, 0, 1);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.14 + t * 0.25, 0.064 * Math.max(0.84, scaleFactor), 2.0, shade, angle, t);
    }

    const tulipSpecs = [];
    for (let ring = 0; ring < 2; ring++) {
      const ringNorm = ring === 0 ? 0.25 : 0.85;
      for (let k = 0; k < 3; k++) {
        tulipSpecs.push({
          azimuth: (k / 3) * Math.PI * 2 + ring * (Math.PI / 3) + (rand() - 0.5) * 0.05,
          ringNorm,
          baseRadius: ring === 0 ? 0.18 : 0.26,
          height: ring === 0 ? 1.56 : 1.50,
          width: ring === 0 ? 0.66 : 0.74,
          tiltAngle: ring === 0 ? 0.44 : 0.58,
          incurve: ring === 0 ? 0.24 : 0.18,
          cupDepth: ring === 0 ? 0.22 : 0.26,
          yOffset: ring === 0 ? 0.04 : 0.0,
        });
      }
    }

    const perPetal = Math.floor(petalCount / tulipSpecs.length);
    let rem = petalCount;
    for (let p = 0; p < tulipSpecs.length; p++) {
      const spec = tulipSpecs[p];
      const pCount = p === tulipSpecs.length - 1 ? rem : perPetal;
      rem -= pCount;
      const numRows = Math.max(20, Math.round(Math.sqrt(pCount * 1.3)));
      for (let i = 0; i < pCount; i++) {
        const rowIdx = i % numRows;
        const v = THREE.MathUtils.clamp((rowIdx + 0.2 + rand() * 0.6) / numRows, 0.03, 0.99);
        const u = rand() * 2 - 1;
        evalPetalFrame(evalTulipPetalPoint, spec, u, v, _pos, _quat);
        _normal.set(0, 0, 1).applyQuaternion(_quat);
        _pos.addScaledVector(_normal, (rand() - 0.5) * 0.014);
        applyTransform(_pos, _quat, offset, orient, scaleFactor);

        const langIndex = Math.floor(rand() * 120);
        const delay = THREE.MathUtils.clamp(0.14 + spec.ringNorm * 0.35 + v * 0.32 + rand() * 0.15, 0, 1);
        const shade = THREE.MathUtils.clamp(0.14 + Math.pow(v, 1.18) * 0.68 + Math.abs(u) * 0.15, 0.06, 1.0);
        writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.075 * Math.max(0.84, scaleFactor), 1.0, shade, spec.azimuth, v);
      }
    }

    // Smooth tapered tulip receptacle collar
    for (let i = 0; i < calyxCount; i++) {
      const angle = rand() * Math.PI * 2;
      const t = rand();
      const r = 0.11 + t * 0.22;
      const y = 0.18 + t * 0.24;
      _pos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
      _tangentV.set(Math.cos(angle) * 0.5, 0.86, Math.sin(angle) * 0.5).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);
      applyTransform(_pos, _quat, offset, orient, scaleFactor);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.1 + t * 0.25, 0.078 * Math.max(0.84, scaleFactor), 0.0, 0.3 + t * 0.55, angle, t);
    }
  };

  const appendSakuraHead = (stamenCount, petalCount, offset, orient, scaleFactor) => {
    // Radiating delicate sakura stamen filaments
    for (let i = 0; i < stamenCount; i++) {
      const filament = i % 24;
      const angle = (filament / 24) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const t = rand();
      const r = 0.06 + t * 0.28;
      const y = 0.06 + Math.sin(t * Math.PI * 0.65) * 0.22;
      _pos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
      _tangentV.set(Math.cos(angle) * 0.6, 0.8, Math.sin(angle) * 0.6).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);
      applyTransform(_pos, _quat, offset, orient, scaleFactor);
      const shade = THREE.MathUtils.clamp(0.2 + t * 0.78, 0, 1);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.16 + t * 0.22, 0.056 * Math.max(0.82, scaleFactor), 2.0, shade, angle, t);
    }

    const perPetal = Math.floor(petalCount / 5);
    let rem = petalCount;
    for (let p = 0; p < 5; p++) {
      const pCount = p === 4 ? rem : perPetal;
      rem -= pCount;
      const spec = {
        azimuth: (p / 5) * Math.PI * 2 + 0.18,
        baseRadius: 0.12,
        height: 1.08,
        width: 0.44,
        pitchAngle: 0.34 + (rand() - 0.5) * 0.08,
      };
      const numRows = Math.max(14, Math.round(Math.sqrt(pCount * 1.35)));
      for (let i = 0; i < pCount; i++) {
        const rowIdx = i % numRows;
        const v = THREE.MathUtils.clamp((rowIdx + 0.2 + rand() * 0.6) / numRows, 0.04, 0.99);
        const u = rand() * 2 - 1;
        evalPetalFrame(evalSakuraPetalPoint, spec, u, v, _pos, _quat);
        _normal.set(0, 0, 1).applyQuaternion(_quat);
        _pos.addScaledVector(_normal, (rand() - 0.5) * 0.01);
        applyTransform(_pos, _quat, offset, orient, scaleFactor);

        const langIndex = Math.floor(rand() * 120);
        const delay = THREE.MathUtils.clamp(0.18 + v * 0.45 + rand() * 0.2, 0, 1);
        const shade = THREE.MathUtils.clamp(0.22 + Math.pow(v, 1.15) * 0.65 + (rand() - 0.5) * 0.08, 0.08, 1.0);
        writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.068 * Math.max(0.82, scaleFactor), 1.0, shade, spec.azimuth, v);
      }
    }
  };

  if (species === 'rose') {
    const PETAL_COUNT = 20000;
    const CALYX_COUNT = 1050;
    const STEM_COUNT = 2350;
    const LEAF_COUNT = count - PETAL_COUNT - CALYX_COUNT - STEM_COUNT;

    appendRoseHead(PETAL_COUNT, CALYX_COUNT, null, null, 1);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, -2.35, -0.05),
      new THREE.Vector3(-0.08, -1.6, 0.06),
      new THREE.Vector3(-0.04, -0.8, 0.04),
      new THREE.Vector3(0.03, -0.1, -0.02),
      new THREE.Vector3(0.0, 0.42, 0.0),
    ]);
    populateStem(stemCurve, STEM_COUNT, 0.135, 0.038);

    const leafConfigs = [
      { stemT: 0.62, sideAngle: 0.35, length: 1.15, width: 0.48, droop: 0.32, pitch: 0.42, countRatio: 0.38 },
      { stemT: 0.44, sideAngle: 2.75, length: 1.24, width: 0.52, droop: 0.36, pitch: 0.48, countRatio: 0.38 },
      { stemT: 0.28, sideAngle: -1.45, length: 0.94, width: 0.40, droop: 0.26, pitch: 0.52, countRatio: 0.24 },
    ];
    const stemPt = new THREE.Vector3();
    let leafRem = LEAF_COUNT;
    for (let l = 0; l < leafConfigs.length; l++) {
      const cfg = leafConfigs[l];
      const lCount = l === leafConfigs.length - 1 ? leafRem : Math.round(LEAF_COUNT * cfg.countRatio);
      leafRem -= lCount;

      stemCurve.getPoint(cfg.stemT, stemPt);
      const cosS = Math.cos(cfg.sideAngle);
      const sinS = Math.sin(cfg.sideAngle);
      const dirXZ = new THREE.Vector3(cosS, 0, sinS);
      const sideXZ = new THREE.Vector3(-sinS, 0, cosS);

      for (let i = 0; i < lCount; i++) {
        const v = Math.pow(rand(), 0.85);
        const leafWidthAtV = Math.sin(Math.pow(v, 0.72) * Math.PI) * cfg.width;
        const u = rand() * 2 - 1;
        const reach = v * cfg.length;
        const lift = Math.sin(v * Math.PI * 0.75) * cfg.pitch - Math.pow(v, 2.0) * cfg.droop;
        const vFold = Math.abs(u) * 0.06 * Math.sin(v * Math.PI);

        _pos
          .copy(stemPt)
          .addScaledVector(dirXZ, reach)
          .addScaledVector(sideXZ, u * leafWidthAtV)
          .addScaledVector(_up, lift + vFold);

        _tangentU.copy(sideXZ).addScaledVector(_up, Math.sign(u) * 0.14).normalize();
        _tangentV
          .copy(dirXZ)
          .addScaledVector(_up, Math.cos(v * Math.PI * 0.75) * cfg.pitch - 2 * v * cfg.droop)
          .normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        const langIndex = Math.floor(rand() * 120);
        const delay = THREE.MathUtils.clamp(0.12 + v * 0.28 + rand() * 0.22, 0, 1);
        const shade = THREE.MathUtils.clamp(0.28 + Math.abs(u) * 0.45 + v * 0.25 + (rand() - 0.5) * 0.1, 0, 1);
        writeInstance(cursor++, _pos, _quat, langIndex, delay, 0.068, 0.0, shade, cfg.sideAngle, v);
      }
    }
  } else if (species === 'lotus') {
    const POD_COUNT = 1600;
    const PETAL_COUNT = 19500;
    const STEM_COUNT = 2200;
    const PAD_COUNT = count - POD_COUNT - PETAL_COUNT - STEM_COUNT;

    appendLotusHead(POD_COUNT, PETAL_COUNT, null, null, 1);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, -2.35, 0.04),
      new THREE.Vector3(0.06, -1.5, -0.04),
      new THREE.Vector3(0.02, -0.6, 0.02),
      new THREE.Vector3(0.0, 0.45, 0.0),
    ]);
    populateStem(stemCurve, STEM_COUNT, 0.145, 0.035);

    const padCenter = new THREE.Vector3(0.95, -1.18, 0.25);
    for (let i = 0; i < PAD_COUNT; i++) {
      const theta = 0.24 + rand() * (Math.PI * 2 - 0.48);
      const rNorm = Math.sqrt(rand());
      const r = rNorm * 1.15;
      const ripple = Math.sin(theta * 6.0) * 0.04 * Math.pow(rNorm, 2.0);
      const x = padCenter.x + Math.cos(theta) * r;
      const z = padCenter.z + Math.sin(theta) * r;
      const y = padCenter.y + ripple + rNorm * 0.06;

      _pos.set(x, y, z);
      _tangentU.set(-Math.sin(theta), 0.03, Math.cos(theta)).normalize();
      _tangentV.set(Math.cos(theta), 0.18, Math.sin(theta)).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);

      const shade = THREE.MathUtils.clamp(0.25 + rNorm * 0.65 + (rand() - 0.5) * 0.1, 0, 1);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.12 + rNorm * 0.3, 0.072, 0.0, shade, theta, rNorm);
    }
  } else if (species === 'tulip') {
    const STAMEN_COUNT = 1200;
    const PETAL_COUNT = 19200;
    const CALYX_COUNT = 750;
    const STEM_COUNT = 2250;
    const LEAF_COUNT = count - STAMEN_COUNT - PETAL_COUNT - CALYX_COUNT - STEM_COUNT;

    appendTulipHead(PETAL_COUNT, STAMEN_COUNT, CALYX_COUNT, null, null, 1);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, -2.35, 0.04),
      new THREE.Vector3(0.05, -1.45, -0.02),
      new THREE.Vector3(0.03, -0.55, 0.02),
      new THREE.Vector3(0.0, 0.36, 0.0),
    ]);
    populateStem(stemCurve, STEM_COUNT, 0.14, 0.032);

    // Tall clasping tulip strap-leaves rising gracefully from the lower stem
    const tulipLeaves = [
      { stemT: 0.16, sideAngle: 0.45, length: 1.95, width: 0.34, archOut: 0.95, ratio: 0.55 },
      { stemT: 0.24, sideAngle: 3.45, length: 1.78, width: 0.30, archOut: 0.85, ratio: 0.45 },
    ];
    const stemPt = new THREE.Vector3();
    let leafRem = LEAF_COUNT;
    for (let l = 0; l < tulipLeaves.length; l++) {
      const cfg = tulipLeaves[l];
      const lCount = l === tulipLeaves.length - 1 ? leafRem : Math.round(LEAF_COUNT * cfg.ratio);
      leafRem -= lCount;

      stemCurve.getPoint(cfg.stemT, stemPt);
      const cosS = Math.cos(cfg.sideAngle);
      const sinS = Math.sin(cfg.sideAngle);
      const dirXZ = new THREE.Vector3(cosS, 0, sinS);
      const sideXZ = new THREE.Vector3(-sinS, 0, cosS);

      for (let i = 0; i < lCount; i++) {
        const v = Math.pow(rand(), 0.88);
        const wEnv = Math.sin(Math.pow(v, 0.65) * Math.PI) * (1.0 - 0.15 * v);
        const u = rand() * 2 - 1;
        const reach = Math.pow(v, 1.35) * cfg.archOut;
        const lift = Math.sin(v * Math.PI * 0.62) * cfg.length;
        const gutter = Math.abs(u) * 0.08 * Math.sin(v * Math.PI);

        _pos
          .copy(stemPt)
          .addScaledVector(dirXZ, reach)
          .addScaledVector(sideXZ, u * wEnv * cfg.width)
          .addScaledVector(_up, lift + gutter);

        _tangentU.copy(sideXZ).addScaledVector(_up, Math.sign(u) * 0.18).normalize();
        _tangentV.copy(dirXZ).multiplyScalar(1.35 * cfg.archOut).addScaledVector(_up, Math.cos(v * Math.PI * 0.62) * cfg.length).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        const shade = THREE.MathUtils.clamp(0.22 + v * 0.55 + Math.abs(u) * 0.25, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.12 + v * 0.3, 0.072, 0.0, shade, cfg.sideAngle, v);
      }
    }
  } else if (species === 'cherry') {
    // Artistic sakura branch holding 3 blooming 5-petal cherry blossoms + leaves
    const MAIN_BLOSSOMS = [
      { pos: new THREE.Vector3(-0.08, 0.72, 0.16), euler: new THREE.Euler(-0.55, 0.2, 0.12), scale: 1.18, petalCount: 7400, stamenCount: 1100 },
      { pos: new THREE.Vector3(-1.02, 0.18, 0.22), euler: new THREE.Euler(-0.48, -0.35, 0.38), scale: 0.92, petalCount: 5400, stamenCount: 850 },
      { pos: new THREE.Vector3(0.95, 0.42, -0.08), euler: new THREE.Euler(-0.62, 0.42, -0.28), scale: 0.88, petalCount: 4800, stamenCount: 750 },
    ];
    const usedBlossom = MAIN_BLOSSOMS.reduce((sum, b) => sum + b.petalCount + b.stamenCount, 0);
    const BRANCH_COUNT = 3100;
    const LEAF_COUNT = count - usedBlossom - BRANCH_COUNT;

    for (const blossom of MAIN_BLOSSOMS) {
      const q = new THREE.Quaternion().setFromEuler(blossom.euler);
      appendSakuraHead(blossom.stamenCount, blossom.petalCount, blossom.pos, q, blossom.scale);
    }

    // Thick gnarled cherry wood branch & offshoot twigs
    const mainBranch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.75, -2.05, -0.28),
      new THREE.Vector3(-0.85, -1.05, -0.14),
      new THREE.Vector3(-0.12, -0.22, -0.02),
      new THREE.Vector3(0.55, 0.18, -0.06),
      new THREE.Vector3(1.18, 0.56, -0.12),
    ]);
    populateStem(mainBranch, Math.round(BRANCH_COUNT * 0.58), 0.145, 0.048);

    const twigLeft = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.72, -0.88, -0.1),
      new THREE.Vector3(-0.92, -0.34, 0.08),
      new THREE.Vector3(-1.02, 0.14, 0.2),
    ]);
    populateStem(twigLeft, Math.round(BRANCH_COUNT * 0.22), 0.072, 0.025);

    const twigTop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, -0.24, -0.02),
      new THREE.Vector3(-0.12, 0.28, 0.08),
      new THREE.Vector3(-0.08, 0.68, 0.15),
    ]);
    populateStem(twigTop, BRANCH_COUNT - Math.round(BRANCH_COUNT * 0.58) - Math.round(BRANCH_COUNT * 0.22), 0.078, 0.024);

    // Young serrated-style sakura leaves sprouting beside the twigs
    const leafAnchors = [
      { pos: new THREE.Vector3(0.32, 0.06, -0.04), angle: -0.75, length: 0.92, width: 0.36, ratio: 0.38 },
      { pos: new THREE.Vector3(-0.52, -0.64, -0.05), angle: 2.35, length: 0.88, width: 0.34, ratio: 0.34 },
      { pos: new THREE.Vector3(0.84, 0.38, -0.08), angle: 0.65, length: 0.78, width: 0.30, ratio: 0.28 },
    ];
    let leafRem = LEAF_COUNT;
    for (let l = 0; l < leafAnchors.length; l++) {
      const cfg = leafAnchors[l];
      const lCount = l === leafAnchors.length - 1 ? leafRem : Math.round(LEAF_COUNT * cfg.ratio);
      leafRem -= lCount;

      const cosS = Math.cos(cfg.angle);
      const sinS = Math.sin(cfg.angle);
      const dirXZ = new THREE.Vector3(cosS, 0, sinS);
      const sideXZ = new THREE.Vector3(-sinS, 0, cosS);

      for (let i = 0; i < lCount; i++) {
        const v = Math.pow(rand(), 0.85);
        const wEnv = Math.sin(Math.pow(v, 0.7) * Math.PI);
        const u = rand() * 2 - 1;
        const reach = v * cfg.length;
        const lift = Math.sin(v * Math.PI * 0.75) * 0.28 - Math.pow(v, 2.0) * 0.16;

        _pos
          .copy(cfg.pos)
          .addScaledVector(dirXZ, reach)
          .addScaledVector(sideXZ, u * wEnv * cfg.width)
          .addScaledVector(_up, lift + Math.abs(u) * 0.04);

        _tangentU.copy(sideXZ).addScaledVector(_up, Math.sign(u) * 0.12).normalize();
        _tangentV.copy(dirXZ).addScaledVector(_up, 0.15 - 0.3 * v).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        const shade = THREE.MathUtils.clamp(0.28 + Math.abs(u) * 0.42 + v * 0.28, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.15 + v * 0.28, 0.064, 0.0, shade, cfg.angle, v);
      }
    }
  } else if (species === 'bouquet') {
    // Multi-flower bouquet: Hero Rose + Lotus + Tulip + 2 Sakura blooms + gathered stems & leaves
    const roseBudget = { petal: 7600, calyx: 420 };
    const lotusBudget = { pod: 520, petal: 5200 };
    const tulipBudget = { petal: 4800, stamen: 380, calyx: 260 };
    const sakuraLeftBudget = { stamen: 260, petal: 1450 };
    const sakuraRightBudget = { stamen: 260, petal: 1450 };

    appendRoseHead(
      roseBudget.petal,
      roseBudget.calyx,
      new THREE.Vector3(0.0, 0.46, 0.12),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0.08, 0.0)),
      0.86
    );
    appendLotusHead(
      lotusBudget.pod,
      lotusBudget.petal,
      new THREE.Vector3(-1.08, -0.05, -0.24),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.22, 0.32)),
      0.74
    );
    appendTulipHead(
      tulipBudget.petal,
      tulipBudget.stamen,
      tulipBudget.calyx,
      new THREE.Vector3(1.06, 0.12, -0.18),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, -0.18, -0.28)),
      0.78
    );
    appendSakuraHead(
      sakuraLeftBudget.stamen,
      sakuraLeftBudget.petal,
      new THREE.Vector3(-0.74, 0.02, 0.68),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, -0.25, 0.24)),
      0.66
    );
    appendSakuraHead(
      sakuraRightBudget.stamen,
      sakuraRightBudget.petal,
      new THREE.Vector3(0.76, -0.04, 0.65),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.72, 0.28, -0.24)),
      0.66
    );

    const usedSoFar =
      roseBudget.petal +
      roseBudget.calyx +
      lotusBudget.pod +
      lotusBudget.petal +
      tulipBudget.petal +
      tulipBudget.stamen +
      tulipBudget.calyx +
      sakuraLeftBudget.stamen +
      sakuraLeftBudget.petal +
      sakuraRightBudget.stamen +
      sakuraRightBudget.petal;

    const remaining = count - usedSoFar;
    const STEM_TOTAL = Math.round(remaining * 0.56);
    const LEAF_TOTAL = remaining - STEM_TOTAL;

    const stemSpecs = [
      {
        pts: [
          new THREE.Vector3(0.0, -2.32, 0.0),
          new THREE.Vector3(0.02, -1.25, 0.02),
          new THREE.Vector3(0.0, 0.42, 0.1),
        ],
        ratio: 0.26,
        thick: 0.105,
      },
      {
        pts: [
          new THREE.Vector3(-0.08, -2.32, -0.02),
          new THREE.Vector3(-0.46, -1.25, -0.08),
          new THREE.Vector3(-1.04, 0.05, -0.22),
        ],
        ratio: 0.22,
        thick: 0.095,
      },
      {
        pts: [
          new THREE.Vector3(0.08, -2.32, -0.02),
          new THREE.Vector3(0.46, -1.22, -0.06),
          new THREE.Vector3(1.02, 0.18, -0.16),
        ],
        ratio: 0.22,
        thick: 0.095,
      },
      {
        pts: [
          new THREE.Vector3(-0.05, -2.3, 0.04),
          new THREE.Vector3(-0.34, -1.18, 0.34),
          new THREE.Vector3(-0.72, -0.04, 0.64),
        ],
        ratio: 0.15,
        thick: 0.075,
      },
      {
        pts: [
          new THREE.Vector3(0.05, -2.3, 0.04),
          new THREE.Vector3(0.36, -1.18, 0.32),
          new THREE.Vector3(0.74, -0.1, 0.62),
        ],
        ratio: 0.15,
        thick: 0.075,
      },
    ];

    let stemRem = STEM_TOTAL;
    for (let s = 0; s < stemSpecs.length; s++) {
      const cfg = stemSpecs[s];
      const sCount = s === stemSpecs.length - 1 ? stemRem : Math.round(STEM_TOTAL * cfg.ratio);
      stemRem -= sCount;
      populateStem(new THREE.CatmullRomCurve3(cfg.pts), sCount, cfg.thick, 0.028, 0.92);
    }

    // Lush framing foliage fanning around the gathered bouquet collar
    const bouquetLeaves = [
      { pos: new THREE.Vector3(-0.24, -0.82, 0.14), angle: 2.55, length: 1.25, width: 0.48, droop: 0.34, pitch: 0.32, ratio: 0.28 },
      { pos: new THREE.Vector3(0.24, -0.82, 0.14), angle: 0.55, length: 1.25, width: 0.48, droop: 0.34, pitch: 0.32, ratio: 0.28 },
      { pos: new THREE.Vector3(0.0, -0.92, 0.22), angle: 1.57, length: 1.02, width: 0.42, droop: 0.32, pitch: 0.24, ratio: 0.22 },
      { pos: new THREE.Vector3(0.0, -0.78, -0.18), angle: -1.57, length: 1.12, width: 0.44, droop: 0.28, pitch: 0.38, ratio: 0.22 },
    ];
    let leafRem = LEAF_TOTAL;
    for (let l = 0; l < bouquetLeaves.length; l++) {
      const cfg = bouquetLeaves[l];
      const lCount = l === bouquetLeaves.length - 1 ? leafRem : Math.round(LEAF_TOTAL * cfg.ratio);
      leafRem -= lCount;

      const cosS = Math.cos(cfg.angle);
      const sinS = Math.sin(cfg.angle);
      const dirXZ = new THREE.Vector3(cosS, 0, sinS);
      const sideXZ = new THREE.Vector3(-sinS, 0, cosS);

      for (let i = 0; i < lCount; i++) {
        const v = Math.pow(rand(), 0.85);
        const wEnv = Math.sin(Math.pow(v, 0.7) * Math.PI) * cfg.width;
        const u = rand() * 2 - 1;
        const reach = v * cfg.length;
        const lift = Math.sin(v * Math.PI * 0.75) * cfg.pitch - Math.pow(v, 2.0) * cfg.droop;

        _pos
          .copy(cfg.pos)
          .addScaledVector(dirXZ, reach)
          .addScaledVector(sideXZ, u * wEnv)
          .addScaledVector(_up, lift + Math.abs(u) * 0.05);

        _tangentU.copy(sideXZ).addScaledVector(_up, Math.sign(u) * 0.14).normalize();
        _tangentV.copy(dirXZ).addScaledVector(_up, Math.cos(v * Math.PI * 0.75) * cfg.pitch - 2 * v * cfg.droop).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        const shade = THREE.MathUtils.clamp(0.28 + Math.abs(u) * 0.45 + v * 0.25, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.12 + v * 0.28, 0.066, 0.0, shade, cfg.angle, v);
      }
    }
  } else {
    const DISC_COUNT = 6800;
    const PETAL_COUNT = 14200;
    const CALYX_COUNT = 900;
    const STEM_COUNT = 1900;
    const LEAF_COUNT = count - DISC_COUNT - PETAL_COUNT - CALYX_COUNT - STEM_COUNT;

    const headCenter = new THREE.Vector3(0, 0.85, 0.14);
    const headQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.98, 0.08, 0.0));
    const discRadius = 0.86;
    const goldenAngle = 2.39996323;

    const transformToHead = (localP, localQ) => {
      localP.applyQuaternion(headQuat).add(headCenter);
      localQ.premultiply(headQuat);
    };

    for (let i = 0; i < DISC_COUNT; i++) {
      const f = (i + 0.5) / DISC_COUNT;
      const rNorm = Math.sqrt(f);
      const r = rNorm * discRadius;
      const theta = i * goldenAngle;

      const domeY = (1.0 - rNorm * rNorm) * 0.22;
      _pos.set(Math.cos(theta) * r, domeY, Math.sin(theta) * r);

      _tangentU.set(-Math.sin(theta), 0, Math.cos(theta)).normalize();
      _tangentV.set(Math.cos(theta), -rNorm * 0.38, Math.sin(theta)).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);

      transformToHead(_pos, _quat);

      const shade = THREE.MathUtils.clamp(0.06 + Math.pow(rNorm, 1.8) * 0.88 + (rand() - 0.5) * 0.08, 0.02, 1.0);
      const delay = THREE.MathUtils.clamp(0.14 + rNorm * 0.32 + rand() * 0.12, 0, 1);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), delay, 0.065, 2.0, shade, theta, rNorm);
    }

    const numPetals = 38;
    const perPetal = Math.floor(PETAL_COUNT / numPetals);
    let rem = PETAL_COUNT;

    for (let p = 0; p < numPetals; p++) {
      const pCount = p === numPetals - 1 ? rem : perPetal;
      rem -= pCount;
      const isOuter = p % 2 === 1;
      const azimuth = (p / numPetals) * Math.PI * 2 + (rand() - 0.5) * 0.03;
      const petalLen = (isOuter ? 1.28 : 1.18) + (rand() - 0.5) * 0.1;
      const petalMaxW = isOuter ? 0.19 : 0.175;
      const droop = isOuter ? 0.24 : 0.12;
      const twist = (rand() - 0.5) * 0.22;

      const cosA = Math.cos(azimuth);
      const sinA = Math.sin(azimuth);

      for (let i = 0; i < pCount; i++) {
        const v = THREE.MathUtils.clamp((i / pCount) * 0.96 + rand() * 0.04, 0.02, 0.99);
        const wEnv = Math.sin(Math.pow(v, 0.65) * Math.PI);
        const u = rand() * 2 - 1;
        const r = discRadius * 0.9 + v * petalLen;
        const yLocal = (isOuter ? -0.05 : 0.02) + Math.sin(v * Math.PI * 0.65) * 0.1 - Math.pow(v, 2.1) * droop;
        const lateral = u * petalMaxW * wEnv;

        _pos.set(
          r * cosA + lateral * -sinA,
          yLocal + lateral * twist * v,
          r * sinA + lateral * cosA
        );

        _tangentU.set(-sinA, twist * v, cosA).normalize();
        _tangentV.set(cosA, 0.15 - 2 * v * droop, sinA).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        transformToHead(_pos, _quat);

        const shade = THREE.MathUtils.clamp(0.18 + v * 0.72 + (isOuter ? 0.08 : 0.0) + (rand() - 0.5) * 0.06, 0.08, 1.0);
        const delay = THREE.MathUtils.clamp(0.24 + v * 0.45 + rand() * 0.15, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), delay, 0.068, 1.0, shade, azimuth, v);
      }
    }

    for (let i = 0; i < CALYX_COUNT; i++) {
      const angle = rand() * Math.PI * 2;
      const v = rand();
      const r = 0.22 + v * (discRadius * 0.92);
      const yLocal = -0.32 + Math.pow(v, 1.4) * 0.28;
      _pos.set(Math.cos(angle) * r, yLocal, Math.sin(angle) * r);
      _tangentU.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
      _tangentV.set(Math.cos(angle), 0.35, Math.sin(angle)).normalize();
      _normal.crossVectors(_tangentU, _tangentV).normalize();
      _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
      _quat.setFromRotationMatrix(_rotMatrix);
      transformToHead(_pos, _quat);
      writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.15 + rand() * 0.25, 0.075, 0.0, 0.25 + v * 0.6, angle, v);
    }

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, -2.35, -0.25),
      new THREE.Vector3(-0.08, -1.45, -0.18),
      new THREE.Vector3(-0.04, -0.45, -0.12),
      new THREE.Vector3(0.02, 0.38, -0.04),
      new THREE.Vector3(0.0, 0.72, 0.06),
    ]);
    populateStem(stemCurve, STEM_COUNT, 0.155, 0.04);

    const sfLeaves = [
      { stemT: 0.56, sideAngle: 0.25, length: 1.25, width: 0.62, droop: 0.38, pitch: 0.38, ratio: 0.55 },
      { stemT: 0.36, sideAngle: 2.85, length: 1.15, width: 0.56, droop: 0.34, pitch: 0.42, ratio: 0.45 },
    ];
    const stemPt = new THREE.Vector3();
    let leafRem = LEAF_COUNT;
    for (let l = 0; l < sfLeaves.length; l++) {
      const cfg = sfLeaves[l];
      const lCount = l === sfLeaves.length - 1 ? leafRem : Math.round(LEAF_COUNT * cfg.ratio);
      leafRem -= lCount;

      stemCurve.getPoint(cfg.stemT, stemPt);
      const cosS = Math.cos(cfg.sideAngle);
      const sinS = Math.sin(cfg.sideAngle);
      const dirXZ = new THREE.Vector3(cosS, 0, sinS);
      const sideXZ = new THREE.Vector3(-sinS, 0, cosS);

      for (let i = 0; i < lCount; i++) {
        const v = Math.pow(rand(), 0.8);
        const wEnv = Math.sin(Math.pow(v, 0.52) * Math.PI) * (1.0 - 0.18 * v);
        const u = rand() * 2 - 1;
        const reach = v * cfg.length;
        const lift = Math.sin(v * Math.PI * 0.7) * cfg.pitch - Math.pow(v, 2.0) * cfg.droop;

        _pos
          .copy(stemPt)
          .addScaledVector(dirXZ, reach)
          .addScaledVector(sideXZ, u * wEnv * cfg.width)
          .addScaledVector(_up, lift + Math.abs(u) * 0.05);

        _tangentU.copy(sideXZ).addScaledVector(_up, Math.sign(u) * 0.12).normalize();
        _tangentV.copy(dirXZ).addScaledVector(_up, 0.2 - 1.5 * v * cfg.droop).normalize();
        _normal.crossVectors(_tangentU, _tangentV).normalize();
        _tangentV.crossVectors(_normal, _tangentU).normalize();
        _rotMatrix.makeBasis(_tangentU, _tangentV, _normal);
        _quat.setFromRotationMatrix(_rotMatrix);

        const shade = THREE.MathUtils.clamp(0.24 + Math.abs(u) * 0.45 + v * 0.28, 0, 1);
        writeInstance(cursor++, _pos, _quat, Math.floor(rand() * 120), 0.12 + v * 0.28, 0.072, 0.0, shade, cfg.sideAngle, v);
      }
    }
  }

  geometry.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(aStartPos, 3));
  geometry.setAttribute('aStartQuat', new THREE.InstancedBufferAttribute(aStartQuat, 4));
  geometry.setAttribute('aTargetPos', new THREE.InstancedBufferAttribute(aTargetPos, 3));
  geometry.setAttribute('aTargetQuat', new THREE.InstancedBufferAttribute(aTargetQuat, 4));
  geometry.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
  geometry.setAttribute('aBotanical', new THREE.InstancedBufferAttribute(aBotanical, 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 18);

  baseQuad.dispose();
  return geometry;
}
