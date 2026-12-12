import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { MONOCHROME_SHADES } from "../constants/defaults";
import type { ThemeMode } from "../types/packing";

export const MM_TO_WORLD = 0.001;

export interface SceneThemeTokens {
  background: number;
  floorPlane: number;
  gridMajor: number;
  gridMinor: number;
  crateEdge: number;
  crateFloor: number;
  boxEdge: number;
  selectedEdge: number;
  ghostValid: number;
  ghostInvalid: number;
}

export const LIGHT_SCENE_THEME: SceneThemeTokens = {
  background: 0xf4f4f5,
  floorPlane: 0xececef,
  gridMajor: 0xbababa,
  gridMinor: 0xdedee4,
  crateEdge: 0x18181b,
  crateFloor: 0xffffff,
  boxEdge: 0x18181b,
  selectedEdge: 0x000000,
  ghostValid: 0x18181b,
  ghostInvalid: 0xdc2626,
};

export const DARK_SCENE_THEME: SceneThemeTokens = {
  background: 0x0c0c0e,
  floorPlane: 0xececef,
  gridMajor: 0xbababa,
  gridMinor: 0x202026,
  crateEdge: 0xf4f4f5,
  crateFloor: 0xffffff,
  boxEdge: 0x09090b,
  selectedEdge: 0x000000,
  ghostValid: 0x18181b,
  ghostInvalid: 0xef4444,
};

export function getSceneTheme(mode: ThemeMode): SceneThemeTokens {
  return mode === "dark" ? DARK_SCENE_THEME : LIGHT_SCENE_THEME;
}

export function detectSoftwareWebGL(): boolean {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2");
  if (!gl) return true;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function setupStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.01).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function resolveBoxDisplayColor(
  baseColor: string,
  index: number,
  monochrome: boolean,
): string {
  if (!monochrome) return baseColor;
  return MONOCHROME_SHADES[index % MONOCHROME_SHADES.length];
}

export function createEdgeLineMaterial(
  color: number,
  linewidth: number,
  width: number,
  height: number,
  opacity = 1,
): LineMaterial {
  const mat = new LineMaterial({
    color,
    linewidth: Math.max(0.5, linewidth),
    transparent: opacity < 1,
    opacity,
    worldUnits: false,
    depthTest: true,
  });
  mat.resolution.set(width, height);
  return mat;
}
