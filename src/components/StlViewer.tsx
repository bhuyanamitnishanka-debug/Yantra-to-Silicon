import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RotateCcw } from 'lucide-react';
import { parseBinaryStlBuffers, readStlHeader } from '../lib/stl';

export type StlFinish = 'brass' | 'copper' | 'slate' | 'wireframe';
export type StlShading = 'flat' | 'smooth';

interface StlViewerProps {
  stlBytes: Uint8Array;
  label?: string;
  heightClass?: string;
  initialFinish?: StlFinish;
}

const FINISH_CONFIG: Record<
  StlFinish,
  {
    label: string;
    swatch: string;
    color: number;
    metalness: number;
    roughness: number;
    wireframe: boolean;
  }
> = {
  brass: {
    label: 'Brass',
    swatch: '#d4af37',
    color: 0xd4af37,
    metalness: 0.88,
    roughness: 0.28,
    wireframe: false,
  },
  copper: {
    label: 'Copper',
    swatch: '#d97742',
    color: 0xd97742,
    metalness: 0.86,
    roughness: 0.3,
    wireframe: false,
  },
  slate: {
    label: 'Slate',
    swatch: '#94a3b8',
    color: 0x94a3b8,
    metalness: 0.22,
    roughness: 0.56,
    wireframe: false,
  },
  wireframe: {
    label: 'Wire',
    swatch: '#22d3ee',
    color: 0x22d3ee,
    metalness: 0.1,
    roughness: 0.4,
    wireframe: true,
  },
};

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') ||
      probe.getContext('webgl') ||
      probe.getContext('experimental-webgl')) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(
      gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''
    );
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(
      rendererStr
    );
  } catch {
    return true;
  }
}

interface MeshMetrics {
  triangleCount: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  header: string;
}

export default function StlViewer({
  stlBytes,
  label,
  heightClass = 'h-[400px] sm:h-[480px]',
  initialFinish = 'brass',
}: StlViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [finish, setFinish] = useState<StlFinish>(initialFinish);
  const [shading, setShading] = useState<StlShading>('flat');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<MeshMetrics>({
    triangleCount: 0,
    widthMm: 0,
    depthMm: 0,
    heightMm: 0,
    header: '',
  });

  const resetCamRef = useRef<(() => void) | null>(null);
  const finishRef = useRef<StlFinish>(finish);
  const shadingRef = useRef<StlShading>(shading);
  const applyFinishRef = useRef<((next: StlFinish) => void) | null>(null);
  const applyGeometryRef = useRef<((bytes: Uint8Array, shade: StlShading) => void) | null>(
    null
  );

  const parsedHeader = useMemo(() => readStlHeader(stlBytes), [stlBytes]);

  useEffect(() => {
    finishRef.current = finish;
    applyFinishRef.current?.(finish);
  }, [finish]);

  useEffect(() => {
    shadingRef.current = shading;
    applyGeometryRef.current?.(stlBytes, shading);
  }, [stlBytes, shading]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    setWebglError(null);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c14);

    // Environment reflections for brass/copper/slate PBR materials
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 4000);
    camera.position.set(120, 95, 130);

    const controls = new OrbitControls(camera, canvas);
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.autoRotate = false;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 5;
    controls.maxDistance = 1200;

    // 3-point studio lighting calibrated for brass & slate
    const hemiLight = new THREE.HemisphereLight(0xdce8f8, 0x162030, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    keyLight.position.set(140, 220, 130);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4fa, 0.85);
    rimLight.position.set(-150, 110, -140);
    scene.add(rimLight);

    // Subtle ground grid + shadow receiver sitting flush at y = 0
    const groundGeo = new THREE.PlaneGeometry(1200, 1200);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0a111c,
      roughness: 0.94,
      metalness: 0.04,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = !isSoftwareGl;
    groundMesh.position.y = -0.05;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(320, 32, 0x1e334d, 0x111c2d);
    gridHelper.position.y = -0.02;
    scene.add(gridHelper);

    const matCfg = FINISH_CONFIG[finishRef.current];
    const partMaterial = new THREE.MeshStandardMaterial({
      color: matCfg.color,
      metalness: matCfg.metalness,
      roughness: matCfg.roughness,
      wireframe: matCfg.wireframe,
      flatShading: shadingRef.current === 'flat',
    });

    const partMesh = new THREE.Mesh(new THREE.BufferGeometry(), partMaterial);
    partMesh.castShadow = !isSoftwareGl;
    partMesh.receiveShadow = !isSoftwareGl;
    scene.add(partMesh);

    let disposed = false;
    let rafId = 0;
    let fencePollId = 0;
    let renderPending = false;
    let lastCameraPos = new THREE.Vector3(90, 70, 95);
    let lastTarget = new THREE.Vector3(0, 10, 0);

    const renderNow = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    const waitForFenceAndMaybeRender = (gl: WebGL2RenderingContext) => {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        renderPending = false;
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          fencePollId = requestAnimationFrame(poll);
          return;
        }
        gl.deleteSync(sync);
        if (renderPending) {
          renderPending = false;
          requestRender();
        }
      };
      fencePollId = requestAnimationFrame(poll);
    };

    const requestRender = () => {
      if (disposed) return;
      if (isSoftwareGl && renderer.capabilities.isWebGL2) {
        if (renderPending) return;
        if (fencePollId) {
          renderPending = true;
          return;
        }
        renderPending = false;
        renderNow();
        waitForFenceAndMaybeRender(renderer.getContext() as WebGL2RenderingContext);
        return;
      }
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (disposed) return;
        const moving = controls.enableDamping ? controls.update() : false;
        renderNow();
        if (moving) requestRender();
      });
    };

    const frameObject = (radius: number, centerY: number) => {
      const safeR = Math.max(radius, 4);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const dist = (safeR / Math.sin(fovRad / 2)) * 1.18;
      lastTarget.set(0, centerY, 0);
      lastCameraPos.set(dist * 0.72, dist * 0.56, dist * 0.78);
      camera.position.copy(lastCameraPos);
      camera.near = Math.max(0.1, safeR * 0.01);
      camera.far = Math.max(2000, dist * 16);
      camera.updateProjectionMatrix();
      controls.target.copy(lastTarget);
      controls.minDistance = Math.max(4, safeR * 0.35);
      controls.maxDistance = Math.max(400, safeR * 9);
      controls.update();

      // Fit directional light shadow frustum tightly around the mesh
      const sBound = Math.max(12, safeR * 1.65);
      keyLight.shadow.camera.left = -sBound;
      keyLight.shadow.camera.right = sBound;
      keyLight.shadow.camera.top = sBound;
      keyLight.shadow.camera.bottom = -sBound;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = sBound * 10;
      keyLight.position.set(sBound * 1.6, sBound * 2.4, sBound * 1.4);
      keyLight.shadow.camera.updateProjectionMatrix();

      // Scale reference grid sensibly to the active part size
      const gridScale = Math.max(0.35, Math.min(4, safeR / 55));
      gridHelper.scale.set(gridScale, 1, gridScale);
    };

    const applyGeometry = (bytes: Uint8Array, shade: StlShading) => {
      let parsed;
      try {
        parsed = parseBinaryStlBuffers(bytes);
      } catch {
        setWebglError('Unable to parse binary STL mesh data.');
        return;
      }

      const rawGeo = new THREE.BufferGeometry();
      rawGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(parsed.positions, 3)
      );
      rawGeo.setAttribute('normal', new THREE.BufferAttribute(parsed.normals, 3));

      // Rotate CAD Z-up coordinates to Three.js Y-up
      rawGeo.rotateX(-Math.PI / 2);

      let finalGeo: THREE.BufferGeometry = rawGeo;
      if (shade === 'smooth') {
        try {
          rawGeo.deleteAttribute('normal');
          const merged = mergeVertices(rawGeo, 1e-4);
          merged.computeVertexNormals();
          rawGeo.dispose();
          finalGeo = merged;
        } catch {
          rawGeo.computeVertexNormals();
          finalGeo = rawGeo;
        }
      } else {
        rawGeo.computeVertexNormals();
      }

      finalGeo.computeBoundingBox();
      finalGeo.computeBoundingSphere();
      const bbox = finalGeo.boundingBox;
      if (bbox) {
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bbox.getSize(size);
        bbox.getCenter(center);

        // Center X/Z at origin and sit flush on ground plane y = 0
        finalGeo.translate(-center.x, -bbox.min.y, -center.z);
        finalGeo.computeBoundingBox();
        finalGeo.computeBoundingSphere();

        setMetrics({
          triangleCount: parsed.triangleCount,
          widthMm: size.x,
          depthMm: size.z,
          heightMm: size.y,
          header: parsed.header,
        });

        const sphereRadius = finalGeo.boundingSphere?.radius ?? 40;
        frameObject(sphereRadius, size.y * 0.45);
      }

      const prevGeo = partMesh.geometry;
      partMesh.geometry = finalGeo;
      prevGeo.dispose();

      partMaterial.flatShading = shade === 'flat';
      partMaterial.needsUpdate = true;
      requestRender();
    };

    const applyFinish = (next: StlFinish) => {
      const cfg = FINISH_CONFIG[next];
      partMaterial.color.setHex(cfg.color);
      partMaterial.metalness = cfg.metalness;
      partMaterial.roughness = cfg.roughness;
      partMaterial.wireframe = cfg.wireframe;
      partMaterial.needsUpdate = true;
      requestRender();
    };

    applyFinishRef.current = applyFinish;
    applyGeometryRef.current = applyGeometry;
    resetCamRef.current = () => {
      camera.position.copy(lastCameraPos);
      controls.target.copy(lastTarget);
      controls.update();
      requestRender();
    };

    applyGeometry(stlBytes, shadingRef.current);

    const onControlsChange = () => requestRender();
    controls.addEventListener('change', onControlsChange);

    const onDoubleClick = () => resetCamRef.current?.();
    canvas.addEventListener('dblclick', onDoubleClick);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL rendering context was lost. Toggle 2D/3D to restore.');
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    ro.observe(container);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (fencePollId) cancelAnimationFrame(fencePollId);
      ro.disconnect();
      controls.removeEventListener('change', onControlsChange);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      partMesh.geometry.dispose();
      partMaterial.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      envTarget.texture.dispose();
      envTarget.dispose();
      renderer.dispose();
      applyFinishRef.current = null;
      applyGeometryRef.current = null;
      resetCamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglError) {
    return (
      <div
        className={`w-full ${heightClass} flex flex-col items-center justify-center gap-2 bg-[#070c14] text-center px-6`}
      >
        <p className="text-sm font-medium text-ink">3D Preview Unavailable</p>
        <p className="text-xs font-mono text-ink-muted max-w-md">{webglError}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full bg-[#070c14]">
      {/* Dedicated WebGL Mount (siblings outside canvas; zero backdrop-filter) */}
      <div className={`relative w-full ${heightClass}`}>
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label={label ? `3D STL preview for ${label}` : '3D STL mesh preview'}
        />
      </div>

      {/* Compact Solid Control & Telemetry Bar */}
      <div className="px-3.5 py-2.5 bg-surface border-t border-line flex flex-wrap items-center justify-between gap-2.5 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-ink-muted tabular-nums min-w-0">
          {label && <span className="text-ink font-medium truncate max-w-[180px]">{label}</span>}
          <span>{metrics.triangleCount.toLocaleString()} tris</span>
          <span className="text-cyan-vec">
            {metrics.widthMm.toFixed(1)} × {metrics.depthMm.toFixed(1)} ×{' '}
            {metrics.heightMm.toFixed(1)} mm
          </span>
          {parsedHeader && (
            <span className="hidden xl:inline text-ink-dim truncate max-w-[220px]" title={parsedHeader}>
              {parsedHeader}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Flat / Smooth Shading */}
          <div className="inline-flex rounded border border-line bg-canvas p-0.5">
            {(['flat', 'smooth'] as StlShading[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setShading(mode)}
                className={`px-2 py-0.5 rounded-[3px] capitalize transition-colors ${
                  shading === mode
                    ? 'bg-surface-elevated text-ink font-medium'
                    : 'text-ink-dim hover:text-ink'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Material Finish Swatches */}
          <div className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-1.5 py-0.5">
            {(Object.keys(FINISH_CONFIG) as StlFinish[]).map((key) => {
              const item = FINISH_CONFIG[key];
              const active = finish === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFinish(key)}
                  title={item.label}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] transition-colors ${
                    active
                      ? 'bg-surface-elevated text-ink'
                      : 'text-ink-dim hover:text-ink'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Reset Camera */}
          <button
            type="button"
            onClick={() => resetCamRef.current?.()}
            title="Reset camera (or double-click viewport)"
            aria-label="Reset 3D camera"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line-strong text-ink-muted hover:text-ink hover:border-brass transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
