import * as THREE from "three";
import type { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import type { AxisKey, CrateDimensions } from "../types/packing";
import {
  createEdgeLineMaterial,
  MM_TO_WORLD,
  type SceneThemeTokens,
} from "./materials";

export const GIZMO_LAYER = 2;

export class CrateVisuals {
  public group = new THREE.Group();
  private floorMesh: THREE.Mesh;
  private cageLines: LineSegments2 | null = null;
  private gridLines: THREE.LineSegments | null = null;
  private cageMat: LineMaterial;
  private floorMat: THREE.MeshStandardMaterial;
  private gridMat: THREE.LineBasicMaterial;

  constructor(width: number, height: number, theme: SceneThemeTokens) {
    this.floorMat = new THREE.MeshStandardMaterial({
      color: theme.crateFloor,
      roughness: 0.9,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.floorMat,
    );
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    this.group.add(this.floorMesh);

    this.cageMat = createEdgeLineMaterial(
      theme.crateEdge,
      2.5,
      width,
      height,
      0.85,
    );
    this.gridMat = new THREE.LineBasicMaterial({
      color: theme.gridMajor,
      transparent: true,
      opacity: 0.55,
    });
  }

  public rebuild(crate: CrateDimensions, snapGrid: number, visible: boolean) {
    this.group.visible = visible;
    const l = crate.l * MM_TO_WORLD;
    const h = crate.h * MM_TO_WORLD;
    const w = crate.w * MM_TO_WORLD;

    this.floorMesh.scale.set(l, w, 1);
    this.floorMesh.position.set(0, 0.0002, 0);

    if (this.cageLines) {
      this.cageLines.geometry.dispose();
      this.group.remove(this.cageLines);
    }
    const halfL = l / 2;
    const halfH = h / 2;
    const halfW = w / 2;
    const lineGeo = new LineSegmentsGeometry();
    // 9 persistent crate edges (omitting the 3 front edges meeting at +X, +Y, +Z)
    lineGeo.setPositions(
      new Float32Array([
        // 4 floor edges
        -halfL,
        -halfH,
        -halfW,
        halfL,
        -halfH,
        -halfW,
        halfL,
        -halfH,
        -halfW,
        halfL,
        -halfH,
        halfW,
        halfL,
        -halfH,
        halfW,
        -halfL,
        -halfH,
        halfW,
        -halfL,
        -halfH,
        halfW,
        -halfL,
        -halfH,
        -halfW,
        // 3 vertical edges (omitting front corner at +halfL, +halfW)
        -halfL,
        -halfH,
        -halfW,
        -halfL,
        halfH,
        -halfW,
        halfL,
        -halfH,
        -halfW,
        halfL,
        halfH,
        -halfW,
        -halfL,
        -halfH,
        halfW,
        -halfL,
        halfH,
        halfW,
        // 2 back top edges
        -halfL,
        halfH,
        -halfW,
        halfL,
        halfH,
        -halfW,
        -halfL,
        halfH,
        -halfW,
        -halfL,
        halfH,
        halfW,
      ]),
    );
    this.cageLines = new LineSegments2(lineGeo, this.cageMat);
    this.cageLines.position.set(0, halfH, 0);
    this.cageLines.computeLineDistances();
    this.group.add(this.cageLines);

    if (this.gridLines) {
      this.gridLines.geometry.dispose();
      this.group.remove(this.gridLines);
    }

    const stepMm = snapGrid >= 200 ? 200 : snapGrid >= 50 ? 100 : 100;
    const pts: number[] = [];
    for (let xMm = stepMm; xMm < crate.l; xMm += stepMm) {
      const wx = xMm * MM_TO_WORLD - halfL;
      pts.push(wx, 0.0008, -halfW, wx, 0.0008, halfW);
    }
    for (let zMm = stepMm; zMm < crate.w; zMm += stepMm) {
      const wz = zMm * MM_TO_WORLD - halfW;
      pts.push(-halfL, 0.0008, wz, halfL, 0.0008, wz);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.gridLines = new THREE.LineSegments(gridGeo, this.gridMat);
    this.group.add(this.gridLines);
  }

  public applyTheme(theme: SceneThemeTokens) {
    this.floorMat.color.setHex(theme.crateFloor);
    this.cageMat.color.setHex(theme.crateEdge);
    this.gridMat.color.setHex(theme.gridMajor);
  }

  public setResolution(width: number, height: number) {
    this.cageMat.resolution.set(width, height);
  }

  public dispose() {
    this.floorMesh.geometry.dispose();
    this.floorMat.dispose();
    this.cageLines?.geometry.dispose();
    this.cageMat.dispose();
    this.gridLines?.geometry.dispose();
    this.gridMat.dispose();
  }
}

export class AxisGizmo {
  public group = new THREE.Group();
  public hitTargets: THREE.Mesh[] = [];
  private axisColors: Record<AxisKey, { base: number; hover: number }> = {
    x: { base: 0xdc2626, hover: 0xf87171 },
    y: { base: 0x16a34a, hover: 0x4ade80 },
    z: { base: 0x2563eb, hover: 0x60a5fa },
  };
  private visualMats: Record<AxisKey, THREE.MeshBasicMaterial>;

  constructor() {
    this.group.visible = false;
    this.visualMats = {
      x: new THREE.MeshBasicMaterial({
        color: this.axisColors.x.base,
        depthTest: false,
      }),
      y: new THREE.MeshBasicMaterial({
        color: this.axisColors.y.base,
        depthTest: false,
      }),
      z: new THREE.MeshBasicMaterial({
        color: this.axisColors.z.base,
        depthTest: false,
      }),
    };

    this.buildAxis("x", new THREE.Euler(0, 0, -Math.PI / 2));
    this.buildAxis("y", new THREE.Euler(0, 0, 0));
    this.buildAxis("z", new THREE.Euler(Math.PI / 2, 0, 0));
  }

  private buildAxis(axis: AxisKey, rotation: THREE.Euler) {
    const sub = new THREE.Group();
    sub.rotation.copy(rotation);

    const rodGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.34, 8);
    rodGeo.translate(0, 0.17, 0);
    const rod = new THREE.Mesh(rodGeo, this.visualMats[axis]);
    rod.renderOrder = 30;
    sub.add(rod);

    const tipGeo = new THREE.BoxGeometry(0.036, 0.036, 0.036);
    tipGeo.translate(0, 0.35, 0);
    const tip = new THREE.Mesh(tipGeo, this.visualMats[axis]);
    tip.renderOrder = 30;
    sub.add(tip);

    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.42, 8);
    hitGeo.translate(0, 0.2, 0);
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.layers.set(GIZMO_LAYER);
    hitMesh.userData.gizmoAxis = axis;
    sub.add(hitMesh);

    this.hitTargets.push(hitMesh);
    this.group.add(sub);
  }

  public setHoveredAxis(axis: AxisKey | null) {
    (["x", "y", "z"] as AxisKey[]).forEach((k) => {
      const hex =
        k === axis ? this.axisColors[k].hover : this.axisColors[k].base;
      this.visualMats[k].color.setHex(hex);
    });
  }

  public attachTo(worldPos: THREE.Vector3) {
    this.group.position.copy(worldPos);
    this.group.visible = true;
  }

  public detach() {
    this.group.visible = false;
    this.setHoveredAxis(null);
  }

  public dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material))
          obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
