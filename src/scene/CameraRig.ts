import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type {
  CrateDimensions,
  ProjectionMode,
  ViewPreset,
} from "../types/packing";
import { MM_TO_WORLD } from "./materials";

const _targetDir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetFocus = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _shearMatrix = new THREE.Matrix4();

// Cabinet oblique: 45-degree depth at 0.5x scale
const CABINET_SX = -0.5 * Math.SQRT1_2;
const CABINET_SY = -0.5 * Math.SQRT1_2;

export class CameraRig {
  public orthoCamera: THREE.OrthographicCamera;
  public perspCamera: THREE.PerspectiveCamera;
  public activeCamera: THREE.Camera;
  public controls: OrbitControls;

  private projection: ProjectionMode = "ortho";
  private width: number;
  private height: number;
  private frustumHeight = 3.2;
  private transitionActive = false;
  private crateCenter = new THREE.Vector3(0, 0.55, 0);
  private orbitRadius = 5.0;

  constructor(
    domElement: HTMLElement,
    width: number,
    height: number,
    crate: CrateDimensions,
    isSoftwareGl: boolean,
    onInteract: () => void,
  ) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const aspect = this.width / this.height;

    this.perspCamera = new THREE.PerspectiveCamera(40, aspect, 0.05, 120);
    this.orthoCamera = new THREE.OrthographicCamera(
      (-this.frustumHeight * aspect) / 2,
      (this.frustumHeight * aspect) / 2,
      this.frustumHeight / 2,
      -this.frustumHeight / 2,
      0.05,
      120,
    );

    const baseUpdate = this.orthoCamera.updateProjectionMatrix.bind(
      this.orthoCamera,
    );
    this.orthoCamera.updateProjectionMatrix = () => {
      baseUpdate();
      if (this.projection === "oblique") {
        const focusDist = Math.max(
          0.5,
          this.orthoCamera.position.distanceTo(this.controls.target),
        );
        _shearMatrix.set(
          1,
          0,
          CABINET_SX,
          CABINET_SX * focusDist,
          0,
          1,
          CABINET_SY,
          CABINET_SY * focusDist,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          1,
        );
        this.orthoCamera.projectionMatrix.multiply(_shearMatrix);
        this.orthoCamera.projectionMatrixInverse
          .copy(this.orthoCamera.projectionMatrix)
          .invert();
      }
    };

    this.activeCamera = this.orthoCamera;
    this.controls = new OrbitControls(this.activeCamera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 30;
    this.controls.minZoom = 0.25;
    this.controls.maxZoom = 8;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    this.controls.addEventListener("start", () => {
      this.transitionActive = false;
    });
    this.controls.addEventListener("change", () => {
      if (this.projection === "oblique") {
        this.orthoCamera.updateProjectionMatrix();
      }
      onInteract();
    });

    this.updateCrateBounds(crate);
    this.snapToPreset("iso", crate);
  }

  public updateCrateBounds(crate: CrateDimensions) {
    const l = crate.l * MM_TO_WORLD;
    const h = crate.h * MM_TO_WORLD;
    const w = crate.w * MM_TO_WORLD;
    const diag = Math.hypot(l, h, w);
    this.crateCenter.set(0, h * 0.48, 0);
    this.orbitRadius = Math.max(2.6, diag * 1.9);
    this.frustumHeight = Math.max(1.8, diag * 1.15);
    this.updateOrthoFrustum();
  }

  public setProjection(mode: ProjectionMode) {
    if (this.projection === mode) return;
    const prevMode = this.projection;
    const prevCam = this.activeCamera;
    const prevTarget = this.controls.target.clone();
    const dist = prevCam.position.distanceTo(prevTarget);
    const dir = prevCam.position.clone().sub(prevTarget).normalize();

    this.projection = mode;
    const wasOrthoLike = prevMode === "ortho" || prevMode === "oblique";
    const isOrthoLike = mode === "ortho" || mode === "oblique";

    if (isOrthoLike && !wasOrthoLike) {
      const fovRad = THREE.MathUtils.degToRad(this.perspCamera.fov);
      const visibleHeight = 2 * dist * Math.tan(fovRad / 2);
      this.orthoCamera.zoom = this.frustumHeight / Math.max(0.4, visibleHeight);
      this.orthoCamera.position
        .copy(prevTarget)
        .addScaledVector(dir, Math.max(dist, 8));
      this.activeCamera = this.orthoCamera;
    } else if (!isOrthoLike && wasOrthoLike) {
      const fovRad = THREE.MathUtils.degToRad(this.perspCamera.fov);
      const visibleHeight =
        this.frustumHeight / Math.max(0.2, this.orthoCamera.zoom);
      const nextDist = visibleHeight / (2 * Math.tan(fovRad / 2));
      this.perspCamera.position.copy(prevTarget).addScaledVector(dir, nextDist);
      this.perspCamera.updateProjectionMatrix();
      this.activeCamera = this.perspCamera;
    }

    if (isOrthoLike) {
      this.orthoCamera.updateProjectionMatrix();
    }

    this.controls.object = this.activeCamera;
    this.controls.target.copy(prevTarget);
    this.controls.update();
  }

  public animateToPreset(preset: ViewPreset, crate: CrateDimensions) {
    this.updateCrateBounds(crate);
    this.computePresetVectors(preset);
    this.transitionActive = true;
  }

  public snapToPreset(preset: ViewPreset, crate: CrateDimensions) {
    this.updateCrateBounds(crate);
    this.computePresetVectors(preset);
    this.activeCamera.position.copy(_targetPos);
    this.controls.target.copy(_targetFocus);
    this.orthoCamera.zoom = 1;
    this.orthoCamera.updateProjectionMatrix();
    this.controls.update();
    this.transitionActive = false;
  }

  private computePresetVectors(preset: ViewPreset) {
    _targetFocus.copy(this.crateCenter);
    switch (preset) {
      case "x":
        _targetDir.set(1, 0.002, 0).normalize();
        break;
      case "y":
        _targetDir.set(0, 1, 0.002).normalize();
        break;
      case "z":
        _targetDir.set(0, 0.002, 1).normalize();
        break;
      default:
        _targetDir.set(1, 0.78, 1).normalize();
        break;
    }
    const isOrthoLike =
      this.projection === "ortho" || this.projection === "oblique";
    const dist = isOrthoLike
      ? Math.max(10, this.orbitRadius * 2)
      : this.orbitRadius;
    _targetPos.copy(_targetFocus).addScaledVector(_targetDir, dist);
  }

  public stepTransition(delta: number): boolean {
    if (!this.transitionActive) return false;
    const lambda = 10;
    this.controls.target.x = THREE.MathUtils.damp(
      this.controls.target.x,
      _targetFocus.x,
      lambda,
      delta,
    );
    this.controls.target.y = THREE.MathUtils.damp(
      this.controls.target.y,
      _targetFocus.y,
      lambda,
      delta,
    );
    this.controls.target.z = THREE.MathUtils.damp(
      this.controls.target.z,
      _targetFocus.z,
      lambda,
      delta,
    );

    _desiredPos.copy(_targetPos);
    this.activeCamera.position.x = THREE.MathUtils.damp(
      this.activeCamera.position.x,
      _desiredPos.x,
      lambda,
      delta,
    );
    this.activeCamera.position.y = THREE.MathUtils.damp(
      this.activeCamera.position.y,
      _desiredPos.y,
      lambda,
      delta,
    );
    this.activeCamera.position.z = THREE.MathUtils.damp(
      this.activeCamera.position.z,
      _desiredPos.z,
      lambda,
      delta,
    );

    if (this.projection !== "persp") {
      this.orthoCamera.zoom = THREE.MathUtils.damp(
        this.orthoCamera.zoom,
        1,
        lambda,
        delta,
      );
      this.orthoCamera.updateProjectionMatrix();
    }

    this.controls.update();

    const posErr = this.activeCamera.position.distanceTo(_desiredPos);
    const focusErr = this.controls.target.distanceTo(_targetFocus);
    const zoomErr =
      this.projection !== "persp" ? Math.abs(this.orthoCamera.zoom - 1) : 0;

    if (posErr < 0.004 && focusErr < 0.004 && zoomErr < 0.004) {
      this.activeCamera.position.copy(_desiredPos);
      this.controls.target.copy(_targetFocus);
      if (this.projection !== "persp") {
        this.orthoCamera.zoom = 1;
        this.orthoCamera.updateProjectionMatrix();
      }
      this.controls.update();
      this.transitionActive = false;
      return false;
    }
    return true;
  }

  public resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const aspect = this.width / this.height;
    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();
    this.updateOrthoFrustum();
  }

  private updateOrthoFrustum() {
    const aspect = this.width / this.height;
    this.orthoCamera.left = (-this.frustumHeight * aspect) / 2;
    this.orthoCamera.right = (this.frustumHeight * aspect) / 2;
    this.orthoCamera.top = this.frustumHeight / 2;
    this.orthoCamera.bottom = -this.frustumHeight / 2;
    this.orthoCamera.updateProjectionMatrix();
  }

  public dispose() {
    this.controls.dispose();
  }
}
