import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TOTAL_PHRASE_INSTANCES } from '../data/languages.js';
import { buildFlowerGeometry } from '../three/flowerBuilder.js';
import { createFlowerShaderMaterial } from '../three/flowerShader.js';
import { createPhraseAtlas } from '../three/textAtlas.js';

export const CAMERA_PRESETS = [
  { id: 'full', label: 'Full Bloom', position: [0.3, 0.85, 6.2], target: [0, -0.65, 0] },
  { id: 'macro', label: 'Macro Petal', position: [0.65, 1.45, 1.45], target: [0.05, 1.05, 0.1] },
  { id: 'side', label: 'Side Profile', position: [5.4, 0.35, 1.8], target: [0, -0.55, 0] },
  { id: 'overhead', label: 'Overhead', position: [0.1, 4.4, 1.4], target: [0, 0.85, 0] },
];

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _colorScratch = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

export const FlowerCanvas = forwardRef(
  (
    {
      species,
      palette,
      fontId = 'sans',
      bloom,
      autoRotate,
      highlightLang,
      languageEntries,
      cameraPreset,
      replaySeq,
      paused = false,
      onAssemblyProgress,
      onSelectWord,
    },
    ref
  ) => {
    const mountRef = useRef(null);
    const [webglError, setWebglError] = useState(null);

    const speciesRef = useRef(species);
    const paletteRef = useRef(palette);
    const fontIdRef = useRef(fontId);
    const bloomRef = useRef(bloom);
    const autoRotateRef = useRef(autoRotate);
    const highlightLangRef = useRef(highlightLang);
    const entriesRef = useRef(languageEntries);
    const pausedRef = useRef(paused);
    const onProgressRef = useRef(onAssemblyProgress);
    const onSelectWordRef = useRef(onSelectWord);

    speciesRef.current = species;
    paletteRef.current = palette;
    fontIdRef.current = fontId;
    bloomRef.current = bloom;
    autoRotateRef.current = autoRotate;
    highlightLangRef.current = highlightLang;
    entriesRef.current = languageEntries;
    pausedRef.current = paused;
    onProgressRef.current = onAssemblyProgress;
    onSelectWordRef.current = onSelectWord;

    const runtimeRef = useRef({
      isSoftwareGl: false,
      assembleValue: 0,
      camTransitionActive: false,
      lastReportedCount: -1,
      lastReportedLangs: -1,
      lastComplete: false,
    });

    useImperativeHandle(
      ref,
      () => ({
        captureSnapshot: () => {
          const rt = runtimeRef.current;
          const container = mountRef.current;
          if (!rt.renderer || !rt.scene || !rt.camera || !container) {
            return null;
          }

          const renderer = rt.renderer;
          const scene = rt.scene;
          const camera = rt.camera;
          const gl = renderer.getContext();
          const maxRb = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 4096;
          const maxDim = Math.min(3840, maxRb);

          const prevW = Math.max(1, container.clientWidth);
          const prevH = Math.max(1, container.clientHeight);
          const prevPixelRatio = renderer.getPixelRatio();
          const aspect = prevW / prevH;

          let targetW;
          let targetH;
          if (prevW >= prevH) {
            targetW = Math.min(maxDim, Math.max(2560, prevW * 2));
            targetH = Math.max(1, Math.round(targetW / aspect));
          } else {
            targetH = Math.min(maxDim, Math.max(2560, prevH * 2));
            targetW = Math.max(1, Math.round(targetH * aspect));
          }

          renderer.setPixelRatio(1);
          renderer.setSize(targetW, targetH, false);
          camera.aspect = targetW / targetH;
          camera.updateProjectionMatrix();

          if (rt.composer && !rt.isSoftwareGl) {
            rt.composer.setPixelRatio(1);
            rt.composer.setSize(targetW, targetH);
            rt.composer.render();
          } else {
            renderer.render(scene, camera);
          }

          const dataUrl = renderer.domElement.toDataURL('image/png');

          renderer.setPixelRatio(prevPixelRatio);
          renderer.setSize(prevW, prevH, false);
          camera.aspect = prevW / prevH;
          camera.updateProjectionMatrix();

          if (rt.composer && !rt.isSoftwareGl) {
            rt.composer.setPixelRatio(prevPixelRatio);
            rt.composer.setSize(prevW, prevH);
            rt.composer.render();
          } else {
            renderer.render(scene, camera);
          }

          return dataUrl;
        },
      }),
      []
    );

    // Trigger replay when replaySeq changes
    useEffect(() => {
      if (replaySeq > 0) {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        runtimeRef.current.assembleValue = reducedMotion ? 1 : 0;
        runtimeRef.current.lastComplete = false;
        runtimeRef.current.lastReportedCount = -1;
        runtimeRef.current.lastReportedLangs = -1;
      }
    }, [replaySeq]);

    // Trigger smooth camera preset transition
    useEffect(() => {
      const preset = CAMERA_PRESETS.find((p) => p.id === cameraPreset.id);
      if (!preset) return;
      _camGoalPos.set(...preset.position);
      _camGoalTarget.set(...preset.target);
      if (cameraPreset.seq > 0) {
        runtimeRef.current.camTransitionActive = true;
      }
    }, [cameraPreset]);

    // Rebuild flower geometry cleanly when species changes
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt.flowerMesh || !rt.material) return;
      const oldGeo = rt.flowerMesh.geometry;
      const nextGeo = buildFlowerGeometry(species);
      rt.flowerMesh.geometry = nextGeo;
      oldGeo.dispose();

      rt.material.uniforms.uCenterMode.value = species === 'sunflower' ? 1.0 : 0.0;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      rt.assembleValue = reducedMotion ? 1 : 0;
      rt.lastComplete = false;
      rt.lastReportedCount = -1;
      rt.lastReportedLangs = -1;
    }, [species]);

    // Rebuild text atlas cleanly when languageEntries or fontId updates
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt.renderer || !rt.material) return;
      let cancelled = false;

      const rebuildAtlas = () => {
        if (cancelled || !rt.renderer || !rt.material) return;
        const maxTex = rt.renderer.capabilities.maxTextureSize;
        const maxAniso = rt.renderer.capabilities.getMaxAnisotropy();
        const newAtlas = createPhraseAtlas(languageEntries, maxTex, maxAniso, fontId);
        const oldTex = rt.atlasTex;
        rt.atlasTex = newAtlas.texture;
        rt.material.uniforms.uMap.value = newAtlas.texture;
        rt.material.uniforms.uAspectRatios.value = newAtlas.aspectRatios;
        rt.material.needsUpdate = true;
        if (oldTex) oldTex.dispose();
      };

      rebuildAtlas();
      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (!cancelled && fontId !== 'sans') {
            rebuildAtlas();
          }
        });
      }

      return () => {
        cancelled = true;
      };
    }, [languageEntries, fontId]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        try {
          const probeCanvas = document.createElement('canvas');
          const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
      } catch {
        setWebglError('WebGL is unavailable in this browser.');
        return;
      }

      const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setClearColor(0x000000, 1);

      const canvasEl = renderer.domElement;
      canvasEl.style.display = 'block';
      canvasEl.style.width = '100%';
      canvasEl.style.height = '100%';
      container.appendChild(canvasEl);

      const handleContextLost = (e) => {
        e.preventDefault();
      };
      const handleContextRestored = () => {
        setWebglError(null);
      };
      canvasEl.addEventListener('webglcontextlost', handleContextLost);
      canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);
      scene.fog = new THREE.FogExp2(0x000000, 0.032);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const keyLight = new THREE.DirectionalLight(0xffe6f0, 1.8);
      keyLight.position.set(4, 6, 5);
      scene.add(keyLight);

      const hemiLight = new THREE.HemisphereLight(0xcbd5ff, 0x1a0b12, 0.85);
      scene.add(hemiLight);

      const rimLight = new THREE.DirectionalLight(0xffb3d1, 1.2);
      rimLight.position.set(-4, 3, -5);
      scene.add(rimLight);

      const initialPreset = CAMERA_PRESETS[0];
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 60);
      camera.position.set(...initialPreset.position);

      const controls = new OrbitControls(camera, canvasEl);
      controls.target.set(...initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.055;
      controls.enablePan = true;
      controls.minDistance = 0.42;
      controls.maxDistance = 14;
      controls.maxPolarAngle = Math.PI * 0.88;
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.65;

      const onControlStart = () => {
        runtimeRef.current.camTransitionActive = false;
      };
      controls.addEventListener('start', onControlStart);

      const maxTex = renderer.capabilities.maxTextureSize;
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const atlas = createPhraseAtlas(entriesRef.current, maxTex, maxAniso, fontIdRef.current);
      const geometry = buildFlowerGeometry(speciesRef.current);
      const material = createFlowerShaderMaterial(
        atlas.texture,
        atlas.cols,
        atlas.rows,
        atlas.aspectRatios,
        paletteRef.current
      );
      material.uniforms.uCenterMode.value = speciesRef.current === 'sunflower' ? 1.0 : 0.0;

      const flowerMesh = new THREE.Mesh(geometry, material);
      flowerMesh.frustumCulled = false;
      scene.add(flowerMesh);

      // Click-to-inspect any 3D word instance without interfering with OrbitControls drag
      let downX = 0;
      let downY = 0;
      let downTime = 0;
      const onPointerDown = (e) => {
        if (e.button !== 0) return;
        downX = e.clientX;
        downY = e.clientY;
        downTime = performance.now();
      };
      const onPointerUp = (e) => {
        if (e.button !== 0) return;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        const dt = performance.now() - downTime;
        if (dist > 6 || dt > 350) return;
        const rt = runtimeRef.current;
        if (pausedRef.current || rt.assembleValue < 0.55 || !rt.flowerMesh) return;

        const rect = canvasEl.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        _raycaster.setFromCamera(_pointerNdc, camera);
        const ro = _raycaster.ray.origin;
        const rd = _raycaster.ray.direction;

        const geo = rt.flowerMesh.geometry;
        const posArr = geo.attributes.aTargetPos.array;
        const metaArr = geo.attributes.aMeta.array;
        const botArr = geo.attributes.aBotanical.array;
        const curBloom = bloomRef.current;

        let bestLang = null;
        let bestScore = Infinity;

        for (let i = 0; i < TOTAL_PHRASE_INSTANCES; i++) {
          const i3 = i * 3;
          const i4 = i * 4;
          const partType = metaArr[i4 + 3];
          const isPetal = partType > 0.5 && partType < 1.5;
          const baseScale = metaArr[i4 + 2];

          let px = posArr[i3];
          let py = posArr[i3 + 1];
          let pz = posArr[i3 + 2];

          if (isPetal) {
            const bloomOff = (curBloom - 0.5) * 0.45 * botArr[i3 + 2];
            const az = botArr[i3 + 1];
            px += Math.cos(az) * bloomOff;
            py += 0.15 * bloomOff;
            pz += Math.sin(az) * bloomOff;
          }

          const dx = px - ro.x;
          const dy = py - ro.y;
          const dz = pz - ro.z;
          const t = dx * rd.x + dy * rd.y + dz * rd.z;
          if (t <= 0.12) continue;

          const perpSq = dx * dx + dy * dy + dz * dz - t * t;
          const hitRadius = baseScale * 1.35;
          if (perpSq <= hitRadius * hitRadius) {
            const score = t + Math.sqrt(Math.max(0, perpSq)) * 8.0;
            if (score < bestScore) {
              bestScore = score;
              bestLang = Math.round(metaArr[i4]);
            }
          }
        }

        onSelectWordRef.current?.(bestLang);
      };

      canvasEl.addEventListener('pointerdown', onPointerDown);
      canvasEl.addEventListener('pointerup', onPointerUp);

      // Post-processing subtle bloom polish on hardware GPUs
      let composer;
      let bloomPass;
      if (!isSoftwareGl) {
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(pixelRatio);
        composer.setSize(width, height);
        composer.addPass(new RenderPass(scene, camera));

        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.24, 0.48, 0.78);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());

        renderer.compile(scene, camera);
      }

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rt = runtimeRef.current;
      rt.renderer = renderer;
      rt.composer = composer;
      rt.bloomPass = bloomPass;
      rt.scene = scene;
      rt.flowerMesh = flowerMesh;
      rt.material = material;
      rt.atlasTex = atlas.texture;
      rt.controls = controls;
      rt.camera = camera;
      rt.isSoftwareGl = isSoftwareGl;
      rt.assembleValue = reducedMotion ? 1 : 0;

      let frameId = 0;
      let disposed = false;
      let lastTime = performance.now();

      function afterDraw(cb) {
        const gl = renderer.getContext();
        const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync && gl.deleteSync) gl.deleteSync(sync);
            return;
          }
          const state =
            sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync && gl.deleteSync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;

        const now = performance.now();
        const delta = Math.min(0.08, (now - lastTime) / 1000);
        lastTime = now;
        const elapsed = now * 0.001;

        if (!pausedRef.current && rt.assembleValue < 1) {
          rt.assembleValue = Math.min(1, rt.assembleValue + delta / 4.2);
        }

        const easeCount = 1 - Math.pow(1 - rt.assembleValue, 2.2);
        const currentCount =
          rt.assembleValue >= 0.999
            ? TOTAL_PHRASE_INSTANCES
            : Math.round(easeCount * TOTAL_PHRASE_INSTANCES);
        const currentLangs =
          rt.assembleValue >= 0.99
            ? 120
            : Math.min(120, Math.round(Math.pow(rt.assembleValue, 0.72) * 120));
        const isComplete = rt.assembleValue >= 0.999;

        if (
          currentCount !== rt.lastReportedCount ||
          currentLangs !== rt.lastReportedLangs ||
          isComplete !== rt.lastComplete
        ) {
          rt.lastReportedCount = currentCount;
          rt.lastReportedLangs = currentLangs;
          rt.lastComplete = isComplete;
          onProgressRef.current(currentCount, currentLangs, isComplete, rt.assembleValue);
        }

        material.uniforms.uTime.value = elapsed;
        material.uniforms.uAssemble.value = rt.assembleValue;
        material.uniforms.uBloom.value = THREE.MathUtils.damp(
          material.uniforms.uBloom.value,
          bloomRef.current,
          6,
          delta
        );
        material.uniforms.uHighlightLang.value =
          highlightLangRef.current !== null ? highlightLangRef.current : -1;
        material.uniforms.uFocusDist.value = camera.position.distanceTo(controls.target);

        const pal = paletteRef.current;
        const dampAlpha = 1 - Math.exp(-7 * delta);
        material.uniforms.uPetalDark.value.lerp(
          _colorScratch.copy(pal.petalDark),
          dampAlpha
        );
        material.uniforms.uPetalMid.value.lerp(
          _colorScratch.copy(pal.petalMid),
          dampAlpha
        );
        material.uniforms.uPetalLight.value.lerp(
          _colorScratch.copy(pal.petalLight),
          dampAlpha
        );
        material.uniforms.uPetalRim.value.lerp(
          _colorScratch.copy(pal.petalRim),
          dampAlpha
        );
        material.uniforms.uStemDark.value.lerp(
          _colorScratch.copy(pal.stemDark),
          dampAlpha
        );
        material.uniforms.uStemLight.value.lerp(
          _colorScratch.copy(pal.stemLight),
          dampAlpha
        );

        if (autoRotateRef.current && rt.assembleValue > 0.3) {
          controls.autoRotate = true;
        } else {
          controls.autoRotate = false;
        }

        if (rt.camTransitionActive) {
          const camDamp = 1 - Math.exp(-5.5 * delta);
          camera.position.lerp(_camGoalPos, camDamp);
          controls.target.lerp(_camGoalTarget, camDamp);
          if (
            camera.position.distanceTo(_camGoalPos) < 0.015 &&
            controls.target.distanceTo(_camGoalTarget) < 0.015
          ) {
            camera.position.copy(_camGoalPos);
            controls.target.copy(_camGoalTarget);
            rt.camTransitionActive = false;
          }
        }

        controls.update();
        if (composer && !isSoftwareGl) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      tick();

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer && !isSoftwareGl) {
          composer.setSize(w, h);
        }
        if (bloomPass) {
          bloomPass.resolution.set(w, h);
        }
      };
      window.addEventListener('resize', handleResize);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        controls.removeEventListener('start', onControlStart);
        canvasEl.removeEventListener('pointerdown', onPointerDown);
        canvasEl.removeEventListener('pointerup', onPointerUp);
        canvasEl.removeEventListener('webglcontextlost', handleContextLost);
        canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        composer?.dispose();
        flowerMesh.geometry.dispose();
        material.dispose();
        rt.atlasTex?.dispose();
        envTexture.dispose();
        renderer.dispose();
        if (canvasEl.parentNode === container) {
          container.removeChild(canvasEl);
        }
      };
    }, []);

    if (webglError) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-black text-zinc-300 p-6">
          <div className="max-w-md text-center space-y-2">
            <p className="font-display text-2xl text-white">3D Viewport Unavailable</p>
            <p className="text-sm text-zinc-400">{webglError}</p>
          </div>
        </div>
      );
    }

    return (
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />
    );
  }
);

FlowerCanvas.displayName = 'FlowerCanvas';
