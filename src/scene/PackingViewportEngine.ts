import * as THREE from "three";
import { getEffectiveSize } from "../systems/spatialSolver";
import type { PlacementResult } from "../types/packing";
import {
  BOX_LAYER,
  type BoxVisualNode,
  createPlacedBoxNode,
  disposeBoxVisualNode,
  GhostBoxVisual,
} from "./BoxGroupBuilder";
import { CameraRig } from "./CameraRig";
import { AxisGizmo, CrateVisuals } from "./CrateAndGizmo";
import {
  detectSoftwareWebGL,
  getSceneTheme,
  MM_TO_WORLD,
  resolveBoxDisplayColor,
  type SceneThemeTokens,
  setupStudioEnvironment,
} from "./materials";
import {
  setRayFromCamera,
  solveRayToSurfacePlacement,
  toNdc,
} from "./raycastHelpers";
import {
  createStudioRig,
  createWebGLRenderer,
  type StudioRig,
} from "./studioSetup";
import {
  type InteractionCallbacks,
  type InteractionState,
  ViewportInteractionController,
} from "./ViewportInteractionController";

export class PackingViewportEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private envTexture: THREE.Texture;
  private studioRig: StudioRig;
  private cameraRig: CameraRig;
  private crateVisuals: CrateVisuals;
  private gizmo: AxisGizmo;
  private ghost: GhostBoxVisual;
  private interaction: ViewportInteractionController;

  private boxNodes = new Map<string, BoxVisualNode>();
  private boxMeshes: THREE.Mesh[] = [];
  private isSoftwareGl: boolean;
  private themeTokens: SceneThemeTokens;
  private state: InteractionState | null = null;
  private lastPresetTrigger = -1;

  private extRaycaster = new THREE.Raycaster();
  private extNdc = new THREE.Vector2();
  private clock = new THREE.Clock();
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private externalGhostResult: PlacementResult | null = null;

  constructor(
    container: HTMLElement,
    initial: InteractionState,
    callbacks: InteractionCallbacks,
  ) {
    this.container = container;
    this.state = initial;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.themeTokens = getSceneTheme(initial.preferences.theme);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer = createWebGLRenderer(container, this.isSoftwareGl);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.themeTokens.background);
    this.scene.fog = new THREE.Fog(this.themeTokens.background, 16, 44);
    this.envTexture = setupStudioEnvironment(this.renderer, this.scene);
    this.studioRig = createStudioRig(
      this.scene,
      this.themeTokens,
      this.isSoftwareGl,
    );

    this.cameraRig = new CameraRig(
      this.renderer.domElement,
      width,
      height,
      initial.crate,
      this.isSoftwareGl,
      () => this.requestRender(),
    );

    this.crateVisuals = new CrateVisuals(width, height, this.themeTokens);
    this.scene.add(this.crateVisuals.group);

    this.ghost = new GhostBoxVisual(width, height, this.themeTokens);
    this.scene.add(this.ghost.group);

    this.gizmo = new AxisGizmo();
    this.scene.add(this.gizmo.group);

    this.interaction = new ViewportInteractionController(
      this.renderer.domElement,
      this.cameraRig,
      this.gizmo,
      this.ghost,
      callbacks,
      () => this.requestRender(),
    );

    this.syncState(initial, 0);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraRig.activeCamera);
    }

    window.addEventListener("resize", this.onResize);
    this.renderer.domElement.addEventListener(
      "webglcontextlost",
      this.onContextLost,
    );
    this.renderer.domElement.addEventListener(
      "webglcontextrestored",
      this.onContextRestored,
    );
    this.requestRender();
  }

  private onContextLost = (e: Event) => e.preventDefault();
  private onContextRestored = () => this.requestRender();

  public syncState(next: InteractionState, presetTrigger: number) {
    this.state = next;
    this.themeTokens = getSceneTheme(next.preferences.theme);
    this.studioRig.applyTheme(this.scene, this.themeTokens);
    this.studioRig.setPlaneVisible(next.preferences.showPlane);

    this.crateVisuals.applyTheme(this.themeTokens);
    this.crateVisuals.rebuild(
      next.crate,
      next.preferences.snapGrid,
      next.preferences.showCrate,
    );
    this.cameraRig.setProjection(next.preferences.projection);
    this.cameraRig.updateCrateBounds(next.crate);

    if (presetTrigger !== this.lastPresetTrigger) {
      this.lastPresetTrigger = presetTrigger;
      this.cameraRig.animateToPreset(next.preferences.viewPreset, next.crate);
    }

    this.rebuildBoxNodes(next);
    this.interaction.updateContext(
      next,
      this.themeTokens,
      this.boxNodes,
      this.boxMeshes,
    );
    this.syncGizmo(next);
    this.requestRender();
  }

  private rebuildBoxNodes(next: InteractionState) {
    for (const node of this.boxNodes.values()) {
      this.scene.remove(node.group);
      disposeBoxVisualNode(node);
    }
    this.boxNodes.clear();
    this.boxMeshes = [];

    const typeIndexMap = new Map<string, number>();
    next.boxTypes.forEach((bt, idx) => typeIndexMap.set(bt.id, idx));
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);

    const { viewLayer } = next;
    const draggedBoxId = this.interaction.getBodyDragBoxId();
    const visibleBoxes =
      viewLayer === null
        ? next.placedBoxes
        : next.placedBoxes.filter((pb) => pb.layer <= viewLayer);

    for (const pb of visibleBoxes) {
      const bt = next.boxTypesMap.get(pb.typeId);
      if (!bt) continue;
      const faded =
        next.preferences.fadeLowerLayers &&
        viewLayer !== null &&
        pb.layer < viewLayer;
      const node = createPlacedBoxNode(
        pb,
        bt,
        typeIndexMap.get(pb.typeId) ?? 0,
        next.crate,
        next.preferences.monochrome,
        next.preferences.whiteBoxes,
        next.preferences.outlineThickness,
        pb.id === next.selectedBoxId,
        faded,
        this.themeTokens,
        w,
        h,
      );
      if (pb.id === draggedBoxId) node.group.visible = false;
      this.scene.add(node.group);
      this.boxNodes.set(pb.id, node);
      this.boxMeshes.push(node.bodyMesh);
    }
  }

  private syncGizmo(next: InteractionState) {
    if (!next.selectedBoxId || this.interaction.isBodyDragging()) {
      this.gizmo.detach();
      return;
    }
    const node = this.boxNodes.get(next.selectedBoxId);
    if (node) this.gizmo.attachTo(node.group.position);
    else this.gizmo.detach();
  }

  public updateExternalDrag(
    typeId: string,
    rotated: boolean,
    clientX: number,
    clientY: number,
  ): PlacementResult | null {
    if (!this.state) return null;
    const bt = this.state.boxTypesMap.get(typeId);
    if (!bt) return null;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      this.clearExternalDrag();
      return null;
    }

    toNdc(clientX, clientY, rect, this.extNdc);
    this.extRaycaster.layers.set(BOX_LAYER);
    setRayFromCamera(
      this.extRaycaster,
      this.extNdc,
      this.cameraRig.activeCamera,
    );

    const res = solveRayToSurfacePlacement(
      this.extRaycaster,
      this.boxMeshes,
      bt,
      rotated,
      this.state.crate,
      this.state.placedBoxes,
      this.state.boxTypesMap,
      this.state.preferences.snapGrid,
      this.state.preferences.snapSurface,
    );

    if (!res) {
      this.clearExternalDrag();
      return null;
    }

    const eff = getEffectiveSize(bt, rotated);
    const typeIdx = this.state.boxTypes.findIndex((b) => b.id === typeId);
    const color = resolveBoxDisplayColor(
      bt.color,
      Math.max(0, typeIdx),
      this.state.preferences.monochrome,
    );
    this.ghost.update(
      res.x,
      res.y,
      res.z,
      eff.l,
      eff.h,
      eff.w,
      this.state.crate,
      color,
      this.state.preferences.whiteBoxes,
      res.valid,
      this.themeTokens,
    );
    this.externalGhostResult = res;
    this.requestRender();
    return res;
  }

  public setExternalDragging(active: boolean) {
    this.interaction.setExternalDragging(active);
  }

  public clearExternalDrag() {
    this.ghost.hide();
    this.externalGhostResult = null;
    this.requestRender();
  }

  public getLastExternalResult(): PlacementResult | null {
    return this.externalGhostResult;
  }

  public captureCratePng(paddingCssPx = 100): Promise<Blob | null> {
    if (this.disposed || !this.state) return Promise.resolve(null);

    const canvas = this.renderer.domElement;
    const width = canvas.width;
    const height = canvas.height;
    if (width <= 0 || height <= 0) return Promise.resolve(null);

    const camera = this.cameraRig.activeCamera;
    camera.updateMatrixWorld();
    if (
      camera instanceof THREE.PerspectiveCamera ||
      camera instanceof THREE.OrthographicCamera
    ) {
      camera.updateProjectionMatrix();
    }

    const halfL = (this.state.crate.l * MM_TO_WORLD) / 2;
    const h = this.state.crate.h * MM_TO_WORLD;
    const halfW = (this.state.crate.w * MM_TO_WORLD) / 2;

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    const pt = new THREE.Vector3();
    for (const x of [-halfL, halfL]) {
      for (const y of [0, h]) {
        for (const z of [-halfW, halfW]) {
          pt.set(x, y, z).project(camera);
          const px = (pt.x + 1) * 0.5 * width;
          const py = (1 - pt.y) * 0.5 * height;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }

    const pad = paddingCssPx * this.renderer.getPixelRatio();
    let sx = Math.max(0, Math.floor(minX - pad));
    let sy = Math.max(0, Math.floor(minY - pad));
    let ex = Math.min(width, Math.ceil(maxX + pad));
    let ey = Math.min(height, Math.ceil(maxY + pad));

    if (ex <= sx || ey <= sy) {
      sx = 0;
      sy = 0;
      ex = width;
      ey = height;
    }

    const sw = ex - sx;
    const sh = ey - sy;

    const prevGizmoVisible = this.gizmo.group.visible;
    const prevGhostVisible = this.ghost.group.visible;
    this.gizmo.group.visible = false;
    this.ghost.group.visible = false;

    this.renderer.render(this.scene, camera);

    this.gizmo.group.visible = prevGizmoVisible;
    this.ghost.group.visible = prevGhostVisible;
    if (prevGizmoVisible || prevGhostVisible) {
      this.requestRender();
    }

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    return new Promise((resolve) => {
      out.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  private onResize = () => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.cameraRig.resize(width, height);
    this.renderer.setSize(width, height);
    this.crateVisuals.setResolution(width, height);
    this.ghost.setResolution(width, height);
    for (const node of this.boxNodes.values())
      node.edgeMat.resolution.set(width, height);
    this.requestRender();
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const moving = this.cameraRig.stepTransition(delta);
      const damped = this.cameraRig.controls.update();
      this.renderer.render(this.scene, this.cameraRig.activeCamera);

      const done = () => {
        this.renderBusy = false;
        if (moving || damped || this.renderDirty) this.requestRender();
      };
      if (this.isSoftwareGl) this.afterDraw(done);
      else done();
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener("resize", this.onResize);
    this.renderer.domElement.removeEventListener(
      "webglcontextlost",
      this.onContextLost,
    );
    this.renderer.domElement.removeEventListener(
      "webglcontextrestored",
      this.onContextRestored,
    );
    this.interaction.dispose();
    for (const node of this.boxNodes.values()) disposeBoxVisualNode(node);
    this.boxNodes.clear();
    this.crateVisuals.dispose();
    this.gizmo.dispose();
    this.ghost.dispose();
    this.studioRig.dispose(this.scene);
    this.envTexture.dispose();
    this.cameraRig.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
