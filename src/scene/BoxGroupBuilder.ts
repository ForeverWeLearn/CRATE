import * as THREE from "three";
import type { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { getEffectiveSize } from "../systems/spatialSolver";
import type { BoxType, CrateDimensions, PlacedBox } from "../types/packing";
import {
  createEdgeLineMaterial,
  MM_TO_WORLD,
  resolveBoxDisplayColor,
  type SceneThemeTokens,
} from "./materials";

export const BOX_LAYER = 1;

export interface BoxVisualNode {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  edgeLines: LineSegments2;
  bodyMat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  edgeMat: LineMaterial;
}

export function createPlacedBoxNode(
  box: PlacedBox,
  boxType: BoxType,
  typeIndex: number,
  crate: CrateDimensions,
  monochrome: boolean,
  whiteBoxes: boolean,
  outlineThickness: number,
  selected: boolean,
  faded: boolean,
  theme: SceneThemeTokens,
  width: number,
  height: number,
): BoxVisualNode {
  const eff = getEffectiveSize(boxType, box.rotated);
  const wL = eff.l * MM_TO_WORLD;
  const wH = eff.h * MM_TO_WORLD;
  const wW = eff.w * MM_TO_WORLD;

  const group = new THREE.Group();
  group.position.set(
    (box.x + eff.l / 2 - crate.l / 2) * MM_TO_WORLD,
    (box.y + eff.h / 2) * MM_TO_WORLD,
    (box.z + eff.w / 2 - crate.w / 2) * MM_TO_WORLD,
  );

  const opacity = faded ? 0.2 : 1;
  const bodyGeo = new THREE.BoxGeometry(wL, wH, wW);
  const bodyMat = whiteBoxes
    ? new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: faded,
        opacity,
        depthWrite: !faded,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })
    : new THREE.MeshStandardMaterial({
        color: resolveBoxDisplayColor(boxType.color, typeIndex, monochrome),
        transparent: faded,
        opacity,
        depthWrite: !faded,
        roughness: 0.72,
        metalness: 0.04,
        emissive: selected ? 0xffffff : 0x000000,
        emissiveIntensity: selected ? 0.08 : 0,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = !whiteBoxes && !faded;
  bodyMesh.receiveShadow = !whiteBoxes;
  bodyMesh.layers.enable(BOX_LAYER);
  bodyMesh.userData.placedBoxId = box.id;
  group.add(bodyMesh);

  const edges = new THREE.EdgesGeometry(bodyGeo);
  const lineGeo = new LineSegmentsGeometry();
  lineGeo.setPositions(edges.attributes.position.array as Float32Array);
  edges.dispose();

  const edgeWidth = selected
    ? Math.max(outlineThickness + 1.5, 3)
    : outlineThickness;
  const edgeColor = selected ? theme.selectedEdge : theme.boxEdge;
  const edgeOpacity = faded && !selected ? 0.06 : 1;
  const edgeMat = createEdgeLineMaterial(
    edgeColor,
    Math.max(1, edgeWidth),
    width,
    height,
    edgeOpacity,
  );
  const edgeLines = new LineSegments2(lineGeo, edgeMat);
  edgeLines.visible = selected || outlineThickness > 0;
  edgeLines.computeLineDistances();
  group.add(edgeLines);

  return { group, bodyMesh, edgeLines, bodyMat, edgeMat };
}

export function disposeBoxVisualNode(node: BoxVisualNode) {
  node.bodyMesh.geometry.dispose();
  node.bodyMat.dispose();
  node.edgeLines.geometry.dispose();
  node.edgeMat.dispose();
}

export class GhostBoxVisual {
  public group = new THREE.Group();
  private bodyMesh: THREE.Mesh;
  private bodyMat: THREE.MeshBasicMaterial;
  private edgeLines: LineSegments2;
  private edgeMat: LineMaterial;
  private footprintMesh: THREE.Mesh;
  private footprintMat: THREE.MeshBasicMaterial;

  constructor(width: number, height: number, theme: SceneThemeTokens) {
    this.group.visible = false;

    const unitGeo = new THREE.BoxGeometry(1, 1, 1);
    this.bodyMat = new THREE.MeshBasicMaterial({
      color: theme.ghostValid,
      transparent: true,
      opacity: 0.42,
      toneMapped: false,
      depthWrite: false,
    });
    this.bodyMesh = new THREE.Mesh(unitGeo, this.bodyMat);
    this.bodyMesh.renderOrder = 15;
    this.group.add(this.bodyMesh);

    const edges = new THREE.EdgesGeometry(unitGeo);
    const lineGeo = new LineSegmentsGeometry();
    lineGeo.setPositions(edges.attributes.position.array as Float32Array);
    edges.dispose();
    this.edgeMat = createEdgeLineMaterial(
      theme.ghostValid,
      2.5,
      width,
      height,
      0.95,
    );
    this.edgeLines = new LineSegments2(lineGeo, this.edgeMat);
    this.edgeLines.computeLineDistances();
    this.edgeLines.renderOrder = 16;
    this.group.add(this.edgeLines);

    this.footprintMat = new THREE.MeshBasicMaterial({
      color: theme.ghostValid,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.footprintMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.footprintMat,
    );
    this.footprintMesh.rotation.x = -Math.PI / 2;
    this.footprintMesh.renderOrder = 12;
    this.group.add(this.footprintMesh);
  }

  public update(
    x: number,
    y: number,
    z: number,
    effL: number,
    effH: number,
    effW: number,
    crate: CrateDimensions,
    colorHex: string,
    whiteBoxes: boolean,
    valid: boolean,
    theme: SceneThemeTokens,
  ) {
    this.group.visible = true;
    const wL = effL * MM_TO_WORLD;
    const wH = effH * MM_TO_WORLD;
    const wW = effW * MM_TO_WORLD;

    const cx = (x + effL / 2 - crate.l / 2) * MM_TO_WORLD;
    const cy = (y + effH / 2) * MM_TO_WORLD;
    const cz = (z + effW / 2 - crate.w / 2) * MM_TO_WORLD;

    this.bodyMesh.position.set(cx, cy, cz);
    this.bodyMesh.scale.set(wL, wH, wW);
    this.edgeLines.position.set(cx, cy, cz);
    this.edgeLines.scale.set(wL, wH, wW);

    this.footprintMesh.position.set(cx, y * MM_TO_WORLD + 0.001, cz);
    this.footprintMesh.scale.set(wL, wW, 1);

    if (valid) {
      this.bodyMat.color.set(whiteBoxes ? "#ffffff" : colorHex);
      this.edgeMat.color.setHex(theme.ghostValid);
      this.footprintMat.color.setHex(theme.ghostValid);
    } else {
      this.bodyMat.color.setHex(theme.ghostInvalid);
      this.edgeMat.color.setHex(theme.ghostInvalid);
      this.footprintMat.color.setHex(theme.ghostInvalid);
    }
  }

  public hide() {
    this.group.visible = false;
  }

  public setResolution(width: number, height: number) {
    this.edgeMat.resolution.set(width, height);
  }

  public dispose() {
    this.bodyMesh.geometry.dispose();
    this.bodyMat.dispose();
    this.edgeLines.geometry.dispose();
    this.edgeMat.dispose();
    this.footprintMesh.geometry.dispose();
    this.footprintMat.dispose();
  }
}
