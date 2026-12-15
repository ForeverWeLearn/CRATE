import * as THREE from "three";
import { getEffectiveSize, solveAxisMove } from "../systems/spatialSolver";
import type {
  AxisKey,
  BoxType,
  CrateDimensions,
  PlacedBox,
  PlacementResult,
  WorkspacePreferences,
} from "../types/packing";
import {
  BOX_LAYER,
  type BoxVisualNode,
  type GhostBoxVisual,
} from "./BoxGroupBuilder";
import type { CameraRig } from "./CameraRig";
import { type AxisGizmo, GIZMO_LAYER } from "./CrateAndGizmo";
import {
  MM_TO_WORLD,
  resolveBoxDisplayColor,
  type SceneThemeTokens,
} from "./materials";
import {
  createAxisDragPlane,
  pickHoverTarget,
  setRayFromCamera,
  solveRayToSurfacePlacement,
  toNdc,
} from "./raycastHelpers";

export interface InteractionState {
  crate: CrateDimensions;
  boxTypes: BoxType[];
  placedBoxes: PlacedBox[];
  boxTypesMap: Map<string, BoxType>;
  selectedBoxId: string | null;
  viewLayer: number | null;
  preferences: WorkspacePreferences;
}

export interface InteractionCallbacks {
  onSelectBox: (boxId: string | null) => void;
  onCommitMove: (
    boxId: string,
    x: number,
    y: number,
    z: number,
    rotated?: boolean,
  ) => void;
  onRotatePlacedBox: (boxId: string) => void;
  onRotateActiveDrag: () => void;
}

export class ViewportInteractionController {
  private dom: HTMLElement;
  private cameraRig: CameraRig;
  private gizmo: AxisGizmo;
  private ghost: GhostBoxVisual;
  private callbacks: InteractionCallbacks;
  private requestRender: () => void;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private gizmoDrag: {
    boxId: string;
    axis: AxisKey;
    plane: THREE.Plane;
    axisVec: THREE.Vector3;
    startHit: THREE.Vector3;
    startCoord: number;
    currentPos: { x: number; y: number; z: number };
  } | null = null;

  private bodyDrag: {
    boxId: string;
    startX: number;
    startY: number;
    active: boolean;
    rotated: boolean;
    grabOffsetMm: { dx: number; dz: number };
    lastResult: PlacementResult | null;
  } | null = null;
  private bodyDragRightDown = false;
  private bodyDragLeftSeen = false;
  private externalDragging = false;

  private rightDownPos: { x: number; y: number } | null = null;
  private clickCandidate: {
    boxId: string | null;
    x: number;
    y: number;
  } | null = null;
  private state: InteractionState | null = null;
  private themeTokens!: SceneThemeTokens;
  private boxNodes = new Map<string, BoxVisualNode>();
  private boxMeshes: THREE.Mesh[] = [];

  constructor(
    dom: HTMLElement,
    cameraRig: CameraRig,
    gizmo: AxisGizmo,
    ghost: GhostBoxVisual,
    callbacks: InteractionCallbacks,
    requestRender: () => void,
  ) {
    this.dom = dom;
    this.cameraRig = cameraRig;
    this.gizmo = gizmo;
    this.ghost = ghost;
    this.callbacks = callbacks;
    this.requestRender = requestRender;

    this.dom.style.cursor = "all-scroll";
    dom.addEventListener("contextmenu", this.onContextMenu);
    dom.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("mousedown", this.onWindowMouseDown);
    window.addEventListener("mouseup", this.onWindowMouseUp);
    window.addEventListener("contextmenu", this.onWindowContextMenu);
  }

  public updateContext(
    state: InteractionState,
    themeTokens: SceneThemeTokens,
    boxNodes: Map<string, BoxVisualNode>,
    boxMeshes: THREE.Mesh[],
  ) {
    this.state = state;
    this.themeTokens = themeTokens;
    this.boxNodes = boxNodes;
    this.boxMeshes = boxMeshes;
  }

  public isBodyDragging(): boolean {
    return Boolean(this.bodyDrag?.active);
  }

  public getBodyDragBoxId(): string | null {
    return this.bodyDrag?.active ? this.bodyDrag.boxId : null;
  }

  public setExternalDragging(active: boolean) {
    this.externalDragging = active;
    if (active) {
      this.rightDownPos = null;
      this.clickCandidate = null;
      this.cameraRig.controls.enabled = false;
    } else if (!this.bodyDrag && !this.gizmoDrag) {
      this.cameraRig.controls.enabled = true;
    }
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onWindowContextMenu = (e: MouseEvent) => {
    if (this.bodyDrag || this.gizmoDrag) {
      e.preventDefault();
    }
  };

  private activateBodyDrag() {
    if (!this.bodyDrag || this.bodyDrag.active) return;
    this.bodyDrag.active = true;
    this.gizmo.detach();
    const node = this.boxNodes.get(this.bodyDrag.boxId);
    if (node) node.group.visible = false;
  }

  private rotateBodyDrag(clientX: number, clientY: number) {
    if (!this.bodyDrag) return;
    this.activateBodyDrag();
    this.bodyDrag.rotated = !this.bodyDrag.rotated;
    const { dx, dz } = this.bodyDrag.grabOffsetMm;
    this.bodyDrag.grabOffsetMm = { dx: dz, dz: dx };
    this.updateBodyDrag(clientX, clientY);
  }

  private finishBodyDrag(clientX: number, clientY: number) {
    if (!this.bodyDrag) return;
    const drag = this.bodyDrag;
    this.bodyDrag = null;
    this.bodyDragRightDown = false;
    this.bodyDragLeftSeen = false;
    this.cameraRig.controls.enabled = !this.externalDragging;
    this.setDragCursor(false);
    this.ghost.hide();
    const node = this.boxNodes.get(drag.boxId);
    if (node) node.group.visible = true;
    if (drag.active && drag.lastResult?.valid) {
      this.callbacks.onCommitMove(
        drag.boxId,
        drag.lastResult.x,
        drag.lastResult.y,
        drag.lastResult.z,
        drag.rotated,
      );
    } else if (this.state?.selectedBoxId && node) {
      this.gizmo.attachTo(node.group.position);
    }
    this.updateHoverCursor(clientX, clientY);
    this.requestRender();
  }

  private onWindowMouseDown = (e: MouseEvent) => {
    if (this.externalDragging || !this.state) return;
    if (e.button === 2 && this.bodyDrag) {
      e.preventDefault();
      if (!this.bodyDragRightDown) {
        this.bodyDragRightDown = true;
        this.rotateBodyDrag(e.clientX, e.clientY);
      }
    }
  };

  private onWindowMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      this.bodyDragRightDown = false;
    } else if (e.button === 0 && this.bodyDrag) {
      this.finishBodyDrag(e.clientX, e.clientY);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.externalDragging || !this.state) return;
    toNdc(e.clientX, e.clientY, this.dom.getBoundingClientRect(), this.ndc);

    if (e.button === 2) {
      if (this.bodyDrag) {
        if (!this.bodyDragRightDown) {
          this.bodyDragRightDown = true;
          this.rotateBodyDrag(e.clientX, e.clientY);
        }
        return;
      }
      this.rightDownPos = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button !== 0) return;

    if (this.tryStartGizmoDrag()) return;
    const hitSelected = this.tryStartBodyDrag(e.clientX, e.clientY);
    if (hitSelected === "started") return;
    this.clickCandidate = { boxId: hitSelected, x: e.clientX, y: e.clientY };
  };

  private tryStartGizmoDrag(): boolean {
    if (!this.state?.selectedBoxId || !this.gizmo.group.visible) return false;
    this.raycaster.layers.set(GIZMO_LAYER);
    setRayFromCamera(this.raycaster, this.ndc, this.cameraRig.activeCamera);
    const hits = this.raycaster.intersectObjects(this.gizmo.hitTargets, false);
    if (hits.length === 0) return false;

    const axis = hits[0].object.userData.gizmoAxis as AxisKey;
    const box = this.state.placedBoxes.find(
      (b) => b.id === this.state?.selectedBoxId,
    );
    if (!box) return false;

    const { plane, axisVec } = createAxisDragPlane(
      axis,
      this.gizmo.group.position,
      this.cameraRig.activeCamera,
    );
    const startHit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, startHit)) return false;

    this.cameraRig.controls.enabled = false;
    this.setDragCursor(true);
    this.gizmoDrag = {
      boxId: box.id,
      axis,
      plane,
      axisVec,
      startHit,
      startCoord: box[axis],
      currentPos: { x: box.x, y: box.y, z: box.z },
    };
    return true;
  }

  private tryStartBodyDrag(
    clientX: number,
    clientY: number,
  ): "started" | string | null {
    if (!this.state) return null;
    this.raycaster.layers.set(BOX_LAYER);
    setRayFromCamera(this.raycaster, this.ndc, this.cameraRig.activeCamera);
    const hits = this.raycaster.intersectObjects(this.boxMeshes, false);
    if (hits.length === 0) return null;

    const boxId = hits[0].object.userData.placedBoxId as string;
    const box = this.state.placedBoxes.find((b) => b.id === boxId);
    if (!box) return null;
    if (boxId !== this.state.selectedBoxId) return boxId;

    const hitXMm = hits[0].point.x / MM_TO_WORLD + this.state.crate.l / 2;
    const hitZMm = hits[0].point.z / MM_TO_WORLD + this.state.crate.w / 2;
    this.cameraRig.controls.enabled = false;
    this.setDragCursor(true);
    this.bodyDragRightDown = false;
    this.bodyDragLeftSeen = false;
    this.bodyDrag = {
      boxId,
      startX: clientX,
      startY: clientY,
      active: false,
      rotated: box.rotated,
      grabOffsetMm: { dx: hitXMm - box.x, dz: hitZMm - box.z },
      lastResult: null,
    };
    return "started";
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.externalDragging || !this.state) return;
    toNdc(e.clientX, e.clientY, this.dom.getBoundingClientRect(), this.ndc);

    if (this.gizmoDrag) {
      this.stepGizmoDrag();
      return;
    }

    if (this.bodyDrag) {
      if ((e.buttons & 1) !== 0) {
        this.bodyDragLeftSeen = true;
      } else if (this.bodyDragLeftSeen) {
        this.finishBodyDrag(e.clientX, e.clientY);
        return;
      }

      const rightPressed = (e.buttons & 2) !== 0;
      if (rightPressed && !this.bodyDragRightDown) {
        this.bodyDragRightDown = true;
        this.rotateBodyDrag(e.clientX, e.clientY);
        return;
      }
      if (!rightPressed) {
        this.bodyDragRightDown = false;
      }

      if (!this.bodyDrag.active) {
        if (
          Math.hypot(
            e.clientX - this.bodyDrag.startX,
            e.clientY - this.bodyDrag.startY,
          ) < 5
        ) {
          return;
        }
        this.activateBodyDrag();
      }
      this.updateBodyDrag(e.clientX, e.clientY);
      return;
    }

    this.updateHoverCursor(e.clientX, e.clientY);
  };

  private stepGizmoDrag() {
    if (!this.state || !this.gizmoDrag) return;
    setRayFromCamera(this.raycaster, this.ndc, this.cameraRig.activeCamera);
    const currHit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.gizmoDrag.plane, currHit))
      return;

    const deltaMm =
      currHit.sub(this.gizmoDrag.startHit).dot(this.gizmoDrag.axisVec) /
      MM_TO_WORLD;
    const box = this.state.placedBoxes.find(
      (b) => b.id === this.gizmoDrag?.boxId,
    );
    const bt = box ? this.state.boxTypesMap.get(box.typeId) : undefined;
    if (!box || !bt) return;

    const nextPos = solveAxisMove(
      box,
      bt,
      this.gizmoDrag.axis,
      this.gizmoDrag.startCoord + deltaMm,
      this.state.crate,
      this.state.placedBoxes,
      this.state.boxTypesMap,
      this.state.preferences.snapGrid,
      this.state.preferences.snapSurface,
    );
    this.gizmoDrag.currentPos = nextPos;
    const node = this.boxNodes.get(box.id);
    const eff = getEffectiveSize(bt, box.rotated);
    if (node) {
      node.group.position.set(
        (nextPos.x + eff.l / 2 - this.state.crate.l / 2) * MM_TO_WORLD,
        (nextPos.y + eff.h / 2) * MM_TO_WORLD,
        (nextPos.z + eff.w / 2 - this.state.crate.w / 2) * MM_TO_WORLD,
      );
      this.gizmo.attachTo(node.group.position);
      this.requestRender();
    }
  }

  private updateBodyDrag(clientX: number, clientY: number) {
    if (!this.state || !this.bodyDrag) return;
    const box = this.state.placedBoxes.find(
      (b) => b.id === this.bodyDrag?.boxId,
    );
    const bt = box ? this.state.boxTypesMap.get(box.typeId) : undefined;
    if (!box || !bt) return;

    toNdc(clientX, clientY, this.dom.getBoundingClientRect(), this.ndc);
    this.raycaster.layers.set(BOX_LAYER);
    setRayFromCamera(this.raycaster, this.ndc, this.cameraRig.activeCamera);

    const otherMeshes = this.boxMeshes.filter(
      (m) => m.userData.placedBoxId !== box.id,
    );
    const res = solveRayToSurfacePlacement(
      this.raycaster,
      otherMeshes,
      bt,
      this.bodyDrag.rotated,
      this.state.crate,
      this.state.placedBoxes,
      this.state.boxTypesMap,
      this.state.preferences.snapGrid,
      this.state.preferences.snapSurface,
      box.id,
      this.bodyDrag.grabOffsetMm,
    );

    if (res) {
      const eff = getEffectiveSize(bt, this.bodyDrag.rotated);
      const typeIdx = Math.max(
        0,
        this.state.boxTypes.findIndex((b) => b.id === bt.id),
      );
      const color = resolveBoxDisplayColor(
        bt.color,
        typeIdx,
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
      this.bodyDrag.lastResult = res;
    } else {
      this.ghost.hide();
      this.bodyDrag.lastResult = null;
    }
    this.requestRender();
  }

  private setDragCursor(dragging: boolean) {
    this.dom.style.cursor = dragging ? "grabbing" : "all-scroll";
    document.body.style.cursor = dragging ? "grabbing" : "";
  }

  private updateHoverCursor(clientX: number, clientY: number) {
    if (!this.state) return;
    const rect = this.dom.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return;
    }
    toNdc(clientX, clientY, rect, this.ndc);
    const { gizmoAxis, hitBoxId } = pickHoverTarget(
      this.raycaster,
      this.ndc,
      this.cameraRig.activeCamera,
      Boolean(this.state.selectedBoxId && this.gizmo.group.visible),
      this.gizmo.hitTargets,
      this.boxMeshes,
      GIZMO_LAYER,
      BOX_LAYER,
    );
    this.gizmo.setHoveredAxis(gizmoAxis);
    if (gizmoAxis || (hitBoxId && hitBoxId === this.state.selectedBoxId)) {
      this.dom.style.cursor = "grab";
    } else {
      this.dom.style.cursor = hitBoxId ? "pointer" : "all-scroll";
    }
    if (gizmoAxis) this.requestRender();
  }

  private onPointerUp = (e: PointerEvent) => {
    if (this.externalDragging) return;
    if (this.gizmoDrag) {
      const { boxId, currentPos } = this.gizmoDrag;
      this.gizmoDrag = null;
      this.cameraRig.controls.enabled = true;
      this.setDragCursor(false);
      this.updateHoverCursor(e.clientX, e.clientY);
      this.callbacks.onCommitMove(
        boxId,
        currentPos.x,
        currentPos.y,
        currentPos.z,
      );
      return;
    }

    if (this.bodyDrag) {
      this.finishBodyDrag(e.clientX, e.clientY);
      return;
    }

    if (e.button === 2 && this.rightDownPos && this.state) {
      const dist = Math.hypot(
        e.clientX - this.rightDownPos.x,
        e.clientY - this.rightDownPos.y,
      );
      this.rightDownPos = null;
      if (dist < 4) {
        toNdc(e.clientX, e.clientY, this.dom.getBoundingClientRect(), this.ndc);
        this.raycaster.layers.set(BOX_LAYER);
        setRayFromCamera(this.raycaster, this.ndc, this.cameraRig.activeCamera);
        const hits = this.raycaster.intersectObjects(this.boxMeshes, false);
        if (hits.length > 0) {
          const boxId = hits[0].object.userData.placedBoxId as string;
          this.callbacks.onSelectBox(boxId);
          this.callbacks.onRotatePlacedBox(boxId);
        }
      }
      return;
    }

    if (e.button === 0 && this.clickCandidate) {
      const { boxId, x, y } = this.clickCandidate;
      this.clickCandidate = null;
      if (Math.hypot(e.clientX - x, e.clientY - y) < 4) {
        this.callbacks.onSelectBox(boxId);
        this.dom.style.cursor = boxId ? "grab" : "all-scroll";
      }
    }
  };

  public dispose() {
    this.setDragCursor(false);
    this.dom.removeEventListener("contextmenu", this.onContextMenu);
    this.dom.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("mousedown", this.onWindowMouseDown);
    window.removeEventListener("mouseup", this.onWindowMouseUp);
    window.removeEventListener("contextmenu", this.onWindowContextMenu);
  }
}
