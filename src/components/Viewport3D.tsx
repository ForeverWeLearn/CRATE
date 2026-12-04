import type React from "react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type {
  BinInstance,
  BoxDims,
  BoxType,
  CameraPreset,
  CameraProjection,
  CrateSpec,
  DragGhostState,
  GridPos,
  ThemeMode,
} from "../types/packing";
import { computeGravityPlacement, getOrientedDims } from "../utils/packingMath";

interface Viewport3DProps {
  crate: CrateSpec;
  binTypes: BoxType[];
  bins: BinInstance[];
  activeType: BoxType | null;
  activeQueuedCount: number;
  placeholderRotatedY: boolean;
  snapStep: number;
  theme: ThemeMode;
  projection: CameraProjection;
  cameraPresetTrigger: { preset: CameraPreset; seq: number };
  onPlaceAt: (pos: GridPos, dims: BoxDims) => void;
  onRotatePlaceholder: () => void;
  onUnpackBin: (binId: string) => void;
  onStatusMessage: (msg: string | null) => void;
}

function shadeHex(hex: string, factor: number): number {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

function createFlatFaceMaterials(
  hex: string,
  opacity = 1,
): THREE.MeshBasicMaterial[] {
  const transparent = opacity < 1;
  // BoxGeometry face order: +X (right), -X (left), +Y (top), -Y (bottom), +Z (front), -Z (back)
  const factors = [0.86, 0.78, 1.0, 0.68, 0.93, 0.74];
  return factors.map(
    (f) =>
      new THREE.MeshBasicMaterial({
        color: shadeHex(hex, f),
        transparent,
        opacity,
        depthWrite: !transparent,
      }),
  );
}

function chooseGridSteps(maxXZ: number): { minor: number; major: number } {
  if (maxXZ <= 24) return { minor: 1, major: 5 };
  if (maxXZ <= 80) return { minor: 5, major: 20 };
  if (maxXZ <= 300) return { minor: 20, major: 100 };
  if (maxXZ <= 1600) return { minor: 50, major: 200 };
  if (maxXZ <= 4000) return { minor: 100, major: 500 };
  const step = 10 ** Math.floor(Math.log10(maxXZ / 15));
  return { minor: step, major: step * 5 };
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Line
    ) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        // biome-ignore lint/suspicious/useIterableCallbackReturn: idk
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  crate,
  binTypes,
  bins,
  activeType,
  activeQueuedCount,
  placeholderRotatedY,
  snapStep,
  theme,
  projection,
  cameraPresetTrigger,
  onPlaceAt,
  onRotatePlaceholder,
  onUnpackBin,
  onStatusMessage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [hoverHud, setHoverHud] = useState<DragGhostState | null>(null);

  // Latest state refs so WebGL lifecycle never tears down on React state changes
  const stateRef = useRef({
    crate,
    binTypes,
    bins,
    activeType,
    activeQueuedCount,
    placeholderRotatedY,
    snapStep,
    theme,
    projection,
    onPlaceAt,
    onRotatePlaceholder,
    onUnpackBin,
    onStatusMessage,
  });

  stateRef.current = {
    crate,
    binTypes,
    bins,
    activeType,
    activeQueuedCount,
    placeholderRotatedY,
    snapStep,
    theme,
    projection,
    onPlaceAt,
    onRotatePlaceholder,
    onUnpackBin,
    onStatusMessage,
  };

  const sceneApiRef = useRef<{
    rebuildCrate: () => void;
    rebuildBins: () => void;
    updateTheme: () => void;
    switchProjection: (proj: CameraProjection) => void;
    applyCameraPreset: (preset: CameraPreset) => void;
    refreshHoverPlaceholder: () => void;
    requestRender: () => void;
  } | null>(null);

  // Initialize Three.js Scene & Renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      handleContextRestored,
    );

    const scene = new THREE.Scene();

    const perspCamera = new THREE.PerspectiveCamera(
      40,
      width / height,
      1,
      50000,
    );
    const orthoCamera = new THREE.OrthographicCamera(
      -500,
      500,
      500,
      -500,
      -50000,
      50000,
    );
    let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera =
      stateRef.current.projection === "orthogonal" ? orthoCamera : perspCamera;

    const controls = new OrbitControls(activeCamera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.01;
    // Left-drag orbits, Right-drag pans, Wheel zooms; Middle button reserved solely for Unpack click
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: null,
      RIGHT: THREE.MOUSE.PAN,
    };

    const crateGroup = new THREE.Group();
    const binsGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;

    scene.add(crateGroup);
    scene.add(binsGroup);
    scene.add(ghostGroup);

    const binMeshById = new Map<string, THREE.Mesh>();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const fallbackPlane = new THREE.Plane();
    const _hitPoint = new THREE.Vector3();
    const _camDir = new THREE.Vector3();
    const _desiredCamPos = new THREE.Vector3();

    let isTransitioning = false;
    let lastFrameTime = performance.now();
    let lastPointer: { clientX: number; clientY: number } | null = null;
    let hoveredBinId: string | null = null;
    let pointerDownInfo: { button: number; x: number; y: number } | null = null;
    let isCameraDragging = false;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateCameraFrustums(c: CrateSpec) {
      const w = container?.clientWidth || 800;
      const h = container?.clientHeight || 600;
      const aspect = w / Math.max(1, h);
      const maxDim = Math.max(c.length, c.width, c.height, 10);

      perspCamera.aspect = aspect;
      perspCamera.near = Math.max(0.5, maxDim * 0.005);
      perspCamera.far = maxDim * 30;
      perspCamera.updateProjectionMatrix();

      const halfH = orthoCamera.top || maxDim * 0.9;
      orthoCamera.left = -halfH * aspect;
      orthoCamera.right = halfH * aspect;
      orthoCamera.top = halfH;
      orthoCamera.bottom = -halfH;
      orthoCamera.near = -maxDim * 20;
      orthoCamera.far = maxDim * 20;
      orthoCamera.updateProjectionMatrix();

      controls.minDistance = maxDim * 0.35;
      controls.maxDistance = maxDim * 8;
    }

    function getPresetCameraPos(
      preset: CameraPreset,
      c: CrateSpec,
    ): THREE.Vector3 {
      const pivot = new THREE.Vector3(c.length / 2, c.height / 2, c.width / 2);
      const radius =
        Math.sqrt(
          c.length * c.length + c.width * c.width + c.height * c.height,
        ) * 0.5;
      const dist =
        (radius / Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2))) *
        1.18;

      const dir = new THREE.Vector3(1, 0.82, 1);
      if (preset === "top") {
        dir.set(0, 1, 0.002);
      } else if (preset === "front") {
        dir.set(0, 0.04, 1);
      } else if (preset === "side") {
        dir.set(1, 0.04, 0);
      }
      dir.normalize();
      return pivot.clone().addScaledVector(dir, dist);
    }

    function setInitialCamera() {
      const c = stateRef.current.crate;
      const pivot = new THREE.Vector3(c.length / 2, c.height / 2, c.width / 2);
      controls.target.copy(pivot);

      const pos = getPresetCameraPos("iso", c);
      perspCamera.position.copy(pos);
      perspCamera.lookAt(pivot);

      const dist = pos.distanceTo(pivot);
      const halfH =
        dist * Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
      const aspect =
        (container?.clientWidth || 800) /
        Math.max(1, container?.clientHeight || 600);
      orthoCamera.top = halfH;
      orthoCamera.bottom = -halfH;
      orthoCamera.left = -halfH * aspect;
      orthoCamera.right = halfH * aspect;
      orthoCamera.zoom = 1;
      orthoCamera.position.copy(pos);
      orthoCamera.lookAt(pivot);
      orthoCamera.updateProjectionMatrix();

      updateCameraFrustums(c);
      controls.update();
    }

    function requestRender() {
      if (disposed || renderBusy) {
        if (renderBusy) renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
        lastFrameTime = now;

        if (isTransitioning) {
          const lambda = 11;
          activeCamera.position.x = THREE.MathUtils.damp(
            activeCamera.position.x,
            _desiredCamPos.x,
            lambda,
            dt,
          );
          activeCamera.position.y = THREE.MathUtils.damp(
            activeCamera.position.y,
            _desiredCamPos.y,
            lambda,
            dt,
          );
          activeCamera.position.z = THREE.MathUtils.damp(
            activeCamera.position.z,
            _desiredCamPos.z,
            lambda,
            dt,
          );

          if (activeCamera instanceof THREE.OrthographicCamera) {
            const dist = _desiredCamPos.distanceTo(controls.target);
            const targetHalfH =
              dist * Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
            const aspect =
              (container?.clientWidth || 800) /
              Math.max(1, container?.clientHeight || 600);
            const nextHalfH = THREE.MathUtils.damp(
              orthoCamera.top,
              targetHalfH,
              lambda,
              dt,
            );
            orthoCamera.top = nextHalfH;
            orthoCamera.bottom = -nextHalfH;
            orthoCamera.left = -nextHalfH * aspect;
            orthoCamera.right = nextHalfH * aspect;
            orthoCamera.zoom = THREE.MathUtils.damp(
              orthoCamera.zoom,
              1,
              lambda,
              dt,
            );
            orthoCamera.updateProjectionMatrix();
          }

          if (
            activeCamera.position.distanceTo(_desiredCamPos) <
            Math.max(0.5, stateRef.current.crate.length * 0.001)
          ) {
            activeCamera.position.copy(_desiredCamPos);
            isTransitioning = false;
          } else {
            renderDirty = true;
          }
        }

        const controlsChanged = controls.update();
        if (controlsChanged && controls.enableDamping) {
          renderDirty = true;
        }

        renderer.render(scene, activeCamera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function updateTheme() {
      const isDark = stateRef.current.theme === "dark";
      scene.background = new THREE.Color(isDark ? 0x0a0a0a : 0xf4f4f4);
      rebuildCrate();
      rebuildBins();
      refreshHoverPlaceholder();
      requestRender();
    }

    function rebuildCrate() {
      disposeObject3D(crateGroup);
      crateGroup.clear();

      const c = stateRef.current.crate;
      const isDark = stateRef.current.theme === "dark";

      const newPivot = new THREE.Vector3(
        c.length / 2,
        c.height / 2,
        c.width / 2,
      );
      const offset = activeCamera.position.clone().sub(controls.target);
      controls.target.copy(newPivot);
      activeCamera.position.copy(newPivot).add(offset);
      updateCameraFrustums(c);

      // Flat crate floor slab
      const floorGeo = new THREE.PlaneGeometry(c.length, c.width);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0x131313 : 0xe8e8e8,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(c.length / 2, -0.02, c.width / 2);
      crateGroup.add(floorMesh);

      // Adaptive floor grid
      const { minor, major } = chooseGridSteps(Math.max(c.length, c.width));
      const minorPts: number[] = [];
      const majorPts: number[] = [];

      for (let x = 0; x <= c.length; x += minor) {
        const isMajor = x === 0 || x === c.length || x % major === 0;
        const arr = isMajor ? majorPts : minorPts;
        arr.push(x, 0.05, 0, x, 0.05, c.width);
      }
      if (c.length % minor !== 0) {
        majorPts.push(c.length, 0.05, 0, c.length, 0.05, c.width);
      }

      for (let z = 0; z <= c.width; z += minor) {
        const isMajor = z === 0 || z === c.width || z % major === 0;
        const arr = isMajor ? majorPts : minorPts;
        arr.push(0, 0.05, z, c.length, 0.05, z);
      }
      if (c.width % minor !== 0) {
        majorPts.push(0, 0.05, c.width, c.length, 0.05, c.width);
      }

      if (minorPts.length > 0) {
        const minorGeo = new THREE.BufferGeometry();
        minorGeo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(minorPts, 3),
        );
        const minorLines = new THREE.LineSegments(
          minorGeo,
          new THREE.LineBasicMaterial({ color: isDark ? 0x242424 : 0xd4d4d4 }),
        );
        crateGroup.add(minorLines);
      }

      if (majorPts.length > 0) {
        const majorGeo = new THREE.BufferGeometry();
        majorGeo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(majorPts, 3),
        );
        const majorLines = new THREE.LineSegments(
          majorGeo,
          new THREE.LineBasicMaterial({ color: isDark ? 0x424242 : 0xa3a3a3 }),
        );
        crateGroup.add(majorLines);
      }

      // Crate outer wireframe cage
      const cageGeo = new THREE.BoxGeometry(c.length, c.height, c.width);
      const cageEdges = new THREE.EdgesGeometry(cageGeo);
      cageGeo.dispose();
      const cageLines = new THREE.LineSegments(
        cageEdges,
        new THREE.LineBasicMaterial({ color: isDark ? 0x737373 : 0x404040 }),
      );
      cageLines.position.set(c.length / 2, c.height / 2, c.width / 2);
      crateGroup.add(cageLines);

      // Origin corner axis accent lines
      const axisPts = [
        0,
        0.2,
        0,
        c.length,
        0.2,
        0,
        0,
        0.2,
        0,
        0,
        0.2,
        c.width,
        0,
        0,
        0,
        0,
        c.height,
        0,
      ];
      const axisGeo = new THREE.BufferGeometry();
      axisGeo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(axisPts, 3),
      );
      const axisLines = new THREE.LineSegments(
        axisGeo,
        new THREE.LineBasicMaterial({ color: isDark ? 0xffffff : 0x0a0a0a }),
      );
      crateGroup.add(axisLines);

      requestRender();
    }

    function rebuildBins() {
      disposeObject3D(binsGroup);
      binsGroup.clear();
      binMeshById.clear();

      const { bins: currentBins, binTypes: types, theme: t } = stateRef.current;
      const isDark = t === "dark";
      const typeMap = new Map(types.map((bt) => [bt.id, bt]));

      for (const bin of currentBins) {
        if (!bin.placed) continue;
        const bt = typeMap.get(bin.typeId);
        const color = bt?.color ?? "#737373";
        const isHovered = bin.id === hoveredBinId;

        const geo = new THREE.BoxGeometry(
          bin.dimensions.l,
          bin.dimensions.h,
          bin.dimensions.w,
        );
        const mats = createFlatFaceMaterials(color, 1);
        const mesh = new THREE.Mesh(geo, mats);
        mesh.position.set(
          bin.position.x + bin.dimensions.l / 2,
          bin.position.y + bin.dimensions.h / 2,
          bin.position.z + bin.dimensions.w / 2,
        );
        mesh.userData.binId = bin.id;

        const edgeGeo = new THREE.EdgesGeometry(geo);
        const edgeLine = new THREE.LineSegments(
          edgeGeo,
          new THREE.LineBasicMaterial({
            color: isHovered ? (isDark ? 0xffffff : 0x000000) : 0x0a0a0a,
          }),
        );
        mesh.add(edgeLine);

        binsGroup.add(mesh);
        binMeshById.set(bin.id, mesh);
      }

      requestRender();
    }

    function updateGhost(ghost: DragGhostState | null) {
      disposeObject3D(ghostGroup);
      ghostGroup.clear();

      if (!ghost) {
        ghostGroup.visible = false;
        setHoverHud(null);
        requestRender();
        return;
      }

      const isDark = stateRef.current.theme === "dark";
      const fillHex = ghost.isValid ? ghost.color : "#DC2626";
      const outlineHex = ghost.isValid
        ? isDark
          ? 0xffffff
          : 0x0a0a0a
        : 0xef4444;

      const geo = new THREE.BoxGeometry(
        ghost.dimensions.l,
        ghost.dimensions.h,
        ghost.dimensions.w,
      );
      const fillMat = new THREE.MeshBasicMaterial({
        color: fillHex,
        transparent: true,
        opacity: ghost.isValid ? 0.5 : 0.38,
        depthWrite: false,
      });
      const boxMesh = new THREE.Mesh(geo, fillMat);
      boxMesh.position.set(
        ghost.position.x + ghost.dimensions.l / 2,
        ghost.position.y + ghost.dimensions.h / 2,
        ghost.position.z + ghost.dimensions.w / 2,
      );

      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edges = new THREE.LineSegments(
        edgeGeo,
        new THREE.LineBasicMaterial({ color: outlineHex }),
      );
      boxMesh.add(edges);
      ghostGroup.add(boxMesh);

      // Footprint projection on crate floor + vertical drop guides
      const x0 = ghost.position.x;
      const x1 = ghost.position.x + ghost.dimensions.l;
      const z0 = ghost.position.z;
      const z1 = ghost.position.z + ghost.dimensions.w;
      const yBot = ghost.position.y;

      const guidePts = [
        x0,
        0.3,
        z0,
        x1,
        0.3,
        z0,
        x1,
        0.3,
        z0,
        x1,
        0.3,
        z1,
        x1,
        0.3,
        z1,
        x0,
        0.3,
        z1,
        x0,
        0.3,
        z1,
        x0,
        0.3,
        z0,
      ];

      if (yBot > 0) {
        guidePts.push(
          x0,
          0.3,
          z0,
          x0,
          yBot,
          z0,
          x1,
          0.3,
          z0,
          x1,
          yBot,
          z0,
          x1,
          0.3,
          z1,
          x1,
          yBot,
          z1,
          x0,
          0.3,
          z1,
          x0,
          yBot,
          z1,
        );
      }

      const guideGeo = new THREE.BufferGeometry();
      guideGeo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(guidePts, 3),
      );
      const guideLines = new THREE.LineSegments(
        guideGeo,
        new THREE.LineBasicMaterial({ color: outlineHex }),
      );
      ghostGroup.add(guideLines);

      ghostGroup.visible = true;
      setHoverHud(ghost);
      requestRender();
    }

    function computeHoverPlacement(
      clientX: number,
      clientY: number,
    ): { ghost: DragGhostState | null; hitBinId: string | null } {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { ghost: null, hitBinId: null };
      }

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, activeCamera);

      const {
        crate: c,
        bins: currentBins,
        activeType: bt,
        activeQueuedCount: qCount,
        placeholderRotatedY: rotY,
        snapStep: step,
      } = stateRef.current;

      const meshes = Array.from(binMeshById.values());
      const hits = raycaster.intersectObjects(meshes, false);
      const hitBinId =
        hits.length > 0
          ? ((hits[0].object.userData.binId as string) ?? null)
          : null;

      if (!bt || qCount <= 0) {
        return { ghost: null, hitBinId };
      }

      const dims = getOrientedDims(bt, rotY);
      let hitX: number | null = null;
      let hitZ: number | null = null;

      if (hits.length > 0) {
        const hit = hits[0];
        const normal = hit.face?.normal;
        if (normal && Math.abs(normal.y) < 0.5) {
          // Pointing at a side wall of a bin -> offset outward so placeholder aligns flush beside it
          hitX = hit.point.x + normal.x * (dims.l / 2);
          hitZ = hit.point.z + normal.z * (dims.w / 2);
        } else {
          // Pointing at the top face of a bin -> stack directly above
          hitX = hit.point.x;
          hitZ = hit.point.z;
        }
      } else if (Math.abs(raycaster.ray.direction.y) >= 0.08) {
        if (raycaster.ray.intersectPlane(floorPlane, _hitPoint)) {
          hitX = _hitPoint.x;
          hitZ = _hitPoint.z;
        }
      } else {
        activeCamera.getWorldDirection(_camDir);
        fallbackPlane.setFromNormalAndCoplanarPoint(_camDir, controls.target);
        if (raycaster.ray.intersectPlane(fallbackPlane, _hitPoint)) {
          hitX = _hitPoint.x;
          hitZ = _hitPoint.z;
        }
      }

      if (hitX === null || hitZ === null) {
        return { ghost: null, hitBinId };
      }

      // Only show placeholder when pointer is reasonably over/near the crate
      const marginX = Math.max(dims.l * 0.75, c.length * 0.15);
      const marginZ = Math.max(dims.w * 0.75, c.width * 0.15);
      if (
        hitX < -marginX ||
        hitX > c.length + marginX ||
        hitZ < -marginZ ||
        hitZ > c.width + marginZ
      ) {
        return { ghost: null, hitBinId };
      }

      const res = computeGravityPlacement(
        hitX - dims.l / 2,
        hitZ - dims.w / 2,
        dims,
        c,
        currentBins,
        undefined,
        step,
      );

      return {
        hitBinId,
        ghost: {
          binId: "placeholder",
          typeId: bt.id,
          color: bt.color,
          position: res.position,
          dimensions: dims,
          isValid: res.isValid,
        },
      };
    }

    function refreshHoverPlaceholder() {
      if (!lastPointer || isCameraDragging) {
        updateGhost(null);
        return;
      }
      const { ghost, hitBinId } = computeHoverPlacement(
        lastPointer.clientX,
        lastPointer.clientY,
      );
      if (hitBinId !== hoveredBinId) {
        hoveredBinId = hitBinId;
        rebuildBins();
      }
      updateGhost(ghost);
    }

    function switchProjection(proj: CameraProjection) {
      const targetCam = proj === "orthogonal" ? orthoCamera : perspCamera;
      if (targetCam === activeCamera) return;

      const pivot = controls.target.clone();
      const dir = activeCamera.position.clone().sub(pivot);
      const dist = dir.length() || 1;
      dir.normalize();

      if (proj === "orthogonal") {
        const effectiveHalfH =
          dist * Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
        const aspect =
          (container?.clientWidth || 800) /
          Math.max(1, container?.clientHeight || 600);
        orthoCamera.top = effectiveHalfH;
        orthoCamera.bottom = -effectiveHalfH;
        orthoCamera.left = -effectiveHalfH * aspect;
        orthoCamera.right = effectiveHalfH * aspect;
        orthoCamera.zoom = 1;
        orthoCamera.position.copy(activeCamera.position);
        orthoCamera.quaternion.copy(activeCamera.quaternion);
        orthoCamera.updateProjectionMatrix();
      } else {
        const effectiveHalfH =
          orthoCamera.top / Math.max(0.05, orthoCamera.zoom);
        const newDist =
          effectiveHalfH /
          Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
        perspCamera.position.copy(pivot).addScaledVector(dir, newDist);
        perspCamera.lookAt(pivot);
        perspCamera.updateProjectionMatrix();
      }

      activeCamera = targetCam;
      controls.object = activeCamera;
      controls.update();
      requestRender();
    }

    function applyCameraPreset(preset: CameraPreset) {
      const c = stateRef.current.crate;
      controls.target.set(c.length / 2, c.height / 2, c.width / 2);
      _desiredCamPos.copy(getPresetCameraPos(preset, c));
      isTransitioning = true;
      requestRender();
    }

    const onControlsStart = () => {
      isTransitioning = false;
    };
    const onControlsChange = () => {
      requestRender();
    };
    controls.addEventListener("start", onControlsStart);
    controls.addEventListener("change", onControlsChange);

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 1) {
        // Prevent browser autoscroll circle on middle-click
        e.preventDefault();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownInfo = { button: e.button, x: e.clientX, y: e.clientY };
      isCameraDragging = false;
      lastPointer = { clientX: e.clientX, clientY: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      lastPointer = { clientX: e.clientX, clientY: e.clientY };

      if (pointerDownInfo) {
        const dist = Math.hypot(
          e.clientX - pointerDownInfo.x,
          e.clientY - pointerDownInfo.y,
        );
        if (dist > 5 && !isCameraDragging) {
          isCameraDragging = true;
          updateGhost(null);
        }
      }

      if (isCameraDragging) {
        renderer.domElement.style.cursor = "grabbing";
        return;
      }

      const { ghost, hitBinId } = computeHoverPlacement(e.clientX, e.clientY);
      if (hitBinId !== hoveredBinId) {
        hoveredBinId = hitBinId;
        rebuildBins();
      }
      renderer.domElement.style.cursor = ghost ? "crosshair" : "default";
      updateGhost(ghost);
    };

    const onPointerUp = (e: PointerEvent) => {
      const down = pointerDownInfo;
      const wasDragging = isCameraDragging;
      pointerDownInfo = null;
      isCameraDragging = false;
      lastPointer = { clientX: e.clientX, clientY: e.clientY };

      if (!down || wasDragging) {
        refreshHoverPlaceholder();
        return;
      }

      const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      if (dist > 5) {
        refreshHoverPlaceholder();
        return;
      }

      // Short click (< 5px): 3 mouse actions
      if (e.button === 0) {
        // Left-click: place real bin
        const { activeType: bt, activeQueuedCount: qCount } = stateRef.current;
        if (!bt || qCount <= 0) {
          stateRef.current.onStatusMessage(
            "No queued bins left for selected box type",
          );
          return;
        }
        const { ghost } = computeHoverPlacement(e.clientX, e.clientY);
        if (!ghost) {
          stateRef.current.onStatusMessage("Point inside crate to place bin");
          return;
        }
        if (!ghost.isValid) {
          stateRef.current.onStatusMessage(
            "Blocked: exceeds crate bounds or height",
          );
          return;
        }
        stateRef.current.onPlaceAt(ghost.position, ghost.dimensions);
      } else if (e.button === 2) {
        // Right-click: rotate placeholder 90° Y-axis
        stateRef.current.onRotatePlaceholder();
      } else if (e.button === 1) {
        // Middle-click: unpack bin cursor points at
        const { hitBinId } = computeHoverPlacement(e.clientX, e.clientY);
        if (hitBinId) {
          stateRef.current.onUnpackBin(hitBinId);
        }
      }
    };

    const onPointerLeave = () => {
      lastPointer = null;
      pointerDownInfo = null;
      isCameraDragging = false;
      if (hoveredBinId !== null) {
        hoveredBinId = null;
        rebuildBins();
      }
      updateGhost(null);
    };

    renderer.domElement.addEventListener("contextmenu", onContextMenu);
    renderer.domElement.addEventListener("mousedown", onMouseDown);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      renderer.setSize(w, h);
      updateCameraFrustums(stateRef.current.crate);
      requestRender();
    });
    resizeObserver.observe(container);

    sceneApiRef.current = {
      rebuildCrate,
      rebuildBins,
      updateTheme,
      switchProjection,
      applyCameraPreset,
      refreshHoverPlaceholder,
      requestRender,
    };

    scene.background = new THREE.Color(
      stateRef.current.theme === "dark" ? 0x0a0a0a : 0xf4f4f4,
    );
    setInitialCamera();
    rebuildCrate();
    rebuildBins();
    if (!isSoftwareGl) {
      renderer.compile(scene, activeCamera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onControlsStart);
      controls.removeEventListener("change", onControlsChange);
      renderer.domElement.removeEventListener("contextmenu", onContextMenu);
      renderer.domElement.removeEventListener("mousedown", onMouseDown);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost,
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        handleContextRestored,
      );
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Sync crate dimension changes
  useEffect(() => {
    sceneApiRef.current?.rebuildCrate();
    sceneApiRef.current?.refreshHoverPlaceholder();
  }, [crate.length, crate.width, crate.height]);

  // Sync bins / types changes
  useEffect(() => {
    sceneApiRef.current?.rebuildBins();
    sceneApiRef.current?.refreshHoverPlaceholder();
  }, [bins, binTypes]);

  // Sync placeholder state changes immediately under stationary cursor
  useEffect(() => {
    sceneApiRef.current?.refreshHoverPlaceholder();
  }, [activeType, activeQueuedCount, placeholderRotatedY, snapStep]);

  // Sync theme
  useEffect(() => {
    sceneApiRef.current?.updateTheme();
  }, [theme]);

  // Sync camera projection
  useEffect(() => {
    sceneApiRef.current?.switchProjection(projection);
  }, [projection]);

  // Sync camera presets
  useEffect(() => {
    if (cameraPresetTrigger.seq === 0) return;
    sceneApiRef.current?.applyCameraPreset(cameraPresetTrigger.preset);
  }, [cameraPresetTrigger]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#F4F4F4] dark:bg-[#0A0A0A]">
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F4F4F4] dark:bg-[#0A0A0A] text-[#0A0A0A] dark:text-[#F5F5F5] border">
          <div className="p-6 border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#FFFFFF] dark:bg-[#121212] text-sm">
            3D WebGL context interrupted. Restoring viewport...
          </div>
        </div>
      )}

      {/* Live Placeholder Snap Readout */}
      {hoverHud && (
        <div className="pointer-events-none absolute top-4 left-4 z-10 px-3 py-2 border border-[#0A0A0A] dark:border-[#F5F5F5] bg-[#FFFFFF] dark:bg-[#121212] text-[#0A0A0A] dark:text-[#F5F5F5] text-xs font-bold">
          <div className="flex items-center gap-3">
            <span>
              X:{hoverHud.position.x} Y:{hoverHud.position.y} Z:
              {hoverHud.position.z}
            </span>
            <span aria-hidden="true">|</span>
            <span>
              {hoverHud.dimensions.l}×{hoverHud.dimensions.w}×
              {hoverHud.dimensions.h}
            </span>
            <span aria-hidden="true">|</span>
            <span>{hoverHud.isValid ? "OK" : "BLOCKED"}</span>
          </div>
        </div>
      )}
    </div>
  );
};
