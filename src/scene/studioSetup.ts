import * as THREE from "three";
import type { SceneThemeTokens } from "./materials";

export interface StudioRig {
  floorMesh: THREE.Mesh;
  gridHelper: THREE.GridHelper;
  setPlaneVisible: (visible: boolean) => void;
  applyTheme: (scene: THREE.Scene, theme: SceneThemeTokens) => void;
  dispose: (scene: THREE.Scene) => void;
}

export function createWebGLRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
): THREE.WebGLRenderer {
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
  );
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function createStudioRig(
  scene: THREE.Scene,
  theme: SceneThemeTokens,
  isSoftwareGl: boolean,
): StudioRig {
  scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x94a3b8, 0.75));

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
  keyLight.position.set(5, 8, 5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.camera.left = -3.5;
  keyLight.shadow.camera.right = 3.5;
  keyLight.shadow.camera.top = 3.5;
  keyLight.shadow.camera.bottom = -3.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
  rimLight.position.set(-5, 4, -5);
  scene.add(rimLight);

  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({
      color: theme.floorPlane,
      roughness: 0.96,
      metalness: 0,
    }),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.001;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  let gridHelper = new THREE.GridHelper(
    20,
    40,
    theme.gridMajor,
    theme.gridMinor,
  );
  gridHelper.position.y = -0.0004;
  scene.add(gridHelper);
  let planeVisible = true;

  return {
    floorMesh,
    gridHelper,
    setPlaneVisible(visible) {
      planeVisible = visible;
      floorMesh.visible = visible;
      gridHelper.visible = visible;
    },
    applyTheme(targetScene, nextTheme) {
      targetScene.background = new THREE.Color(nextTheme.background);
      if (targetScene.fog instanceof THREE.Fog) {
        targetScene.fog.color.setHex(nextTheme.background);
      }
      (floorMesh.material as THREE.MeshStandardMaterial).color.setHex(
        nextTheme.floorPlane,
      );
      targetScene.remove(gridHelper);
      gridHelper.dispose();
      gridHelper = new THREE.GridHelper(
        20,
        40,
        nextTheme.gridMajor,
        nextTheme.gridMinor,
      );
      gridHelper.position.y = -0.0004;
      gridHelper.visible = planeVisible;
      targetScene.add(gridHelper);
    },
    dispose(targetScene) {
      floorMesh.geometry.dispose();
      (floorMesh.material as THREE.Material).dispose();
      targetScene.remove(gridHelper);
      gridHelper.dispose();
    },
  };
}
