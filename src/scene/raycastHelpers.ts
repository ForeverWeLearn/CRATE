import * as THREE from "three";
import { getEffectiveSize, solveDragPlacement } from "../systems/spatialSolver";
import type {
  AxisKey,
  BoxType,
  CrateDimensions,
  PlacedBox,
  PlacementResult,
  SnapGridValue,
} from "../types/packing";
import { MM_TO_WORLD } from "./materials";

const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _planeNormal = new THREE.Vector3();
const _nearPt = new THREE.Vector3();
const _farPt = new THREE.Vector3();

export function toNdc(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  out: THREE.Vector2,
): THREE.Vector2 {
  out.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  out.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  return out;
}

export function setRayFromCamera(
  raycaster: THREE.Raycaster,
  ndc: THREE.Vector2,
  camera: THREE.Camera,
) {
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    raycaster.setFromCamera(ndc, camera);
    return;
  }
  _nearPt.set(ndc.x, ndc.y, -1).unproject(camera);
  _farPt.set(ndc.x, ndc.y, 1).unproject(camera);
  raycaster.ray.origin.copy(_nearPt);
  raycaster.ray.direction.copy(_farPt).sub(_nearPt).normalize();
}

export function createAxisDragPlane(
  axis: AxisKey,
  originWorld: THREE.Vector3,
  camera: THREE.Camera,
): { plane: THREE.Plane; axisVec: THREE.Vector3 } {
  const axisVec = new THREE.Vector3(
    axis === "x" ? 1 : 0,
    axis === "y" ? 1 : 0,
    axis === "z" ? 1 : 0,
  );
  camera.getWorldDirection(_camDir);
  _perp.crossVectors(_camDir, axisVec);
  if (_perp.lengthSq() < 1e-5) {
    _perp.set(axis === "y" ? 1 : 0, axis === "z" ? 1 : 0, axis === "x" ? 1 : 0);
  }
  _planeNormal.crossVectors(axisVec, _perp).normalize();
  return {
    plane: new THREE.Plane().setFromNormalAndCoplanarPoint(
      _planeNormal,
      originWorld,
    ),
    axisVec,
  };
}

export function pickHoverTarget(
  raycaster: THREE.Raycaster,
  ndc: THREE.Vector2,
  camera: THREE.Camera,
  gizmoVisible: boolean,
  gizmoTargets: THREE.Object3D[],
  boxMeshes: THREE.Object3D[],
  gizmoLayer: number,
  boxLayer: number,
): { gizmoAxis: AxisKey | null; hitBoxId: string | null } {
  if (gizmoVisible) {
    raycaster.layers.set(gizmoLayer);
    setRayFromCamera(raycaster, ndc, camera);
    const gHits = raycaster.intersectObjects(gizmoTargets, false);
    if (gHits.length > 0) {
      return {
        gizmoAxis: gHits[0].object.userData.gizmoAxis as AxisKey,
        hitBoxId: null,
      };
    }
  }
  raycaster.layers.set(boxLayer);
  setRayFromCamera(raycaster, ndc, camera);
  const bHits = raycaster.intersectObjects(boxMeshes, false);
  const hitBoxId =
    bHits.length > 0 ? (bHits[0].object.userData.placedBoxId as string) : null;
  return { gizmoAxis: null, hitBoxId };
}

export function solveRayToSurfacePlacement(
  raycaster: THREE.Raycaster,
  boxMeshes: THREE.Object3D[],
  boxType: BoxType,
  rotated: boolean,
  crate: CrateDimensions,
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
  snapGrid: SnapGridValue,
  snapSurface: boolean,
  ignoreBoxId?: string,
  grabOffsetMm?: { dx: number; dz: number },
): PlacementResult | null {
  const eff = getEffectiveSize(boxType, rotated);
  const hits = raycaster.intersectObjects(boxMeshes, false);

  let rawX: number | null = null;
  let rawZ: number | null = null;
  let preferredY: number | undefined;

  if (hits.length > 0) {
    const hit = hits[0];
    const normal = hit.face?.normal;
    if (normal) {
      if (Math.abs(normal.y) > 0.5) {
        const wxMm = hit.point.x / MM_TO_WORLD + crate.l / 2;
        const wzMm = hit.point.z / MM_TO_WORLD + crate.w / 2;
        rawX = grabOffsetMm ? wxMm - grabOffsetMm.dx : wxMm - eff.l / 2;
        rawZ = grabOffsetMm ? wzMm - grabOffsetMm.dz : wzMm - eff.w / 2;
        preferredY = Math.round(hit.point.y / MM_TO_WORLD);
      } else {
        const wxMm =
          hit.point.x / MM_TO_WORLD + crate.l / 2 + normal.x * (eff.l * 0.52);
        const wzMm =
          hit.point.z / MM_TO_WORLD + crate.w / 2 + normal.z * (eff.w * 0.52);
        rawX = wxMm - eff.l / 2;
        rawZ = wzMm - eff.w / 2;
      }
    }
  } else if (raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
    const wxMm = _hitPoint.x / MM_TO_WORLD + crate.l / 2;
    const wzMm = _hitPoint.z / MM_TO_WORLD + crate.w / 2;
    rawX = grabOffsetMm ? wxMm - grabOffsetMm.dx : wxMm - eff.l / 2;
    rawZ = grabOffsetMm ? wzMm - grabOffsetMm.dz : wzMm - eff.w / 2;
  }

  if (rawX === null || rawZ === null) return null;

  return solveDragPlacement(
    rawX,
    rawZ,
    eff.l,
    eff.h,
    eff.w,
    crate,
    placedBoxes,
    boxTypesMap,
    snapGrid,
    snapSurface,
    ignoreBoxId,
    preferredY,
  );
}
