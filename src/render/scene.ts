/**
 * Renderer, camera, lights, controls, drafting-grid backdrop and part labels.
 * Units are millimetres. Three.js's classic WebGLRenderer (WebGL2): with ~700 separate
 * parts its per-object cost is far lower than WebGPURenderer's, whose WebGL2 fallback is
 * what most Linux browsers would run.
 *
 * Instrument geometry is authored with x towards the player, y up and z towards the treble.
 * In a right-handed scene that puts the treble on the player's left, so everything authored
 * sits under `world`, a reflection z → −z: in world space the treble is at −z, on the right of
 * a player facing the keyboard. Points handed to the camera (targets) are authored points;
 * camera offsets and presets are in world space.
 *
 * The scene is drawn only when something changed: the camera moved (controls, damping or
 * a tween), or `invalidate()` was called (state change, resize, labels). Physics frames call
 * `invalidateMotion()`, drawn at most 30 times a second while the camera is still.
 *
 * The scene root and `world` never move, so their matrices are not recomputed every frame
 * (which would force the whole tree to be); see ActionView for the nodes below them.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import type { ActionView, PartMeshData } from './actionView';
import { PROXY_LAYER } from './partBatches';

export type CameraPreset = 'side' | 'threeQuarter' | 'front' | 'close' | 'piano';

/** Device pixel ratio cap: beyond 1.5 the cost grows faster than the visible gain. */
const MAX_PIXEL_RATIO = 1.5;
/** While only the action moves (camera still), draw at most every this many ms: 30 frames a second. */
const MOTION_FRAME_MS = 1000 / 30;
/** Slack for the jitter of display frames, so that every other 60 Hz frame qualifies. */
const FRAME_SLACK_MS = 3;
/** After start-up or a change of action, draw every frame for a while (pipelines, layout). */
const WARMUP_MS = 1500;

const PRESETS: Record<CameraPreset, THREE.Vector3> = {
  side: new THREE.Vector3(0, 30, 1450),
  threeQuarter: new THREE.Vector3(820, 520, 1250),
  front: new THREE.Vector3(1500, 260, 260),
  close: new THREE.Vector3(30, 20, 640),
  piano: new THREE.Vector3(1900, 2000, 2500),
};

export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly labels: CSS2DRenderer;
  /** Parent of every authored object (action view, piano shell): mirrors z, see the file header. */
  readonly world = new THREE.Group();
  private readonly backdrop = new THREE.Group();
  private readonly scratch = new THREE.Vector3();
  private view: ActionView | null = null;
  /** Tests the part meshes' own layer too: the camera draws their batches instead. */
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private tween: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; start: number; dur: number } | null = null;
  private labelObjects: CSS2DObject[] = [];
  /** Frames still to draw before the loop goes quiet. */
  private framesDue = 0;
  /** The action moved: draw at the motion frame rate. */
  private motionDue = false;
  private lastDraw = 0;
  private warmUntil = 0;
  /** Called before each drawn frame. */
  onFrame: (() => void) | null = null;

  constructor(private readonly host: HTMLElement) {
    this.raycaster.layers.enable(PROXY_LAYER);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'label-layer';
    host.appendChild(this.labels.domElement);

    this.camera = new THREE.PerspectiveCamera(20, 1, 5, 20000);
    this.camera.position.copy(PRESETS.side);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 120;
    this.controls.maxDistance = 6500;

    this.scene.background = new THREE.Color(0xf2ecdf);
    this.world.scale.z = -1;
    this.world.updateMatrixWorld();
    this.world.matrixAutoUpdate = false;
    this.scene.matrixAutoUpdate = false;
    this.scene.add(this.world);
    this.addLights();
    this.addBackdrop();
    new ResizeObserver(() => this.resize()).observe(host);
  }

  async init(): Promise<void> {
    this.resize();
    this.warmUntil = performance.now() + WARMUP_MS;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** Ask for the scene to be drawn again (a couple of frames, so late updates are caught). */
  invalidate(frames = 2): void {
    this.framesDue = Math.max(this.framesDue, frames);
  }

  /** The action moved (physics or replay frame): draw soon, at most at the motion frame rate. */
  invalidateMotion(): void {
    this.motionDue = true;
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xfff6e6, 0x5a4636, 1.6));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
    key.position.set(300, 700, 600);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const cam = key.shadow.camera as THREE.OrthographicCamera;
    cam.left = -400;
    cam.right = 400;
    cam.top = 400;
    cam.bottom = -300;
    cam.near = 100;
    cam.far = 2000;
    key.shadow.bias = -0.0005;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xd8e4f0, 0.7);
    rim.position.set(-500, 200, -400);
    this.scene.add(rim);
  }

  /**
   * Drafting-paper grid behind the instrument (10 mm squares, bold every 50 mm) and a floor.
   * The grid stands 900 mm from the action plane on whichever side faces away from the camera.
   */
  private addBackdrop(): void {
    const make = (step: number, color: number, opacity: number): THREE.LineSegments => {
      const pts: number[] = [];
      for (let x = -2300; x <= 900; x += step) pts.push(x, -700, 0, x, 1300, 0);
      for (let y = -700; y <= 1300; y += step) pts.push(-2300, y, 0, 900, y, 0);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
      return new THREE.LineSegments(g, m);
    };
    this.backdrop.add(make(10, 0xb8a888, 0.3), make(50, 0x9c8a66, 0.55));
    this.backdrop.position.z = -900;
    this.scene.add(this.backdrop);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 6000), new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-700, -701, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  setView(view: ActionView): void {
    if (this.view) this.world.remove(this.view.group);
    this.view = view;
    this.world.add(view.group);
    this.warmUntil = performance.now() + WARMUP_MS;
  }

  /** World position of a point authored in instrument coordinates. */
  toWorld(p: THREE.Vector3): THREE.Vector3 {
    return this.world.localToWorld(p.clone());
  }

  resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  /**
   * Smoothly move the camera to a preset (or an explicit world-space offset) around a target
   * point authored in instrument coordinates (mm).
   */
  goTo(preset: CameraPreset | THREE.Vector3, target: THREE.Vector3, ms = 700): void {
    const tTo = this.toWorld(target);
    const to = tTo.clone().add(preset instanceof THREE.Vector3 ? preset : PRESETS[preset]);
    this.tween = { from: this.camera.position.clone(), to, tFrom: this.controls.target.clone(), tTo, start: performance.now(), dur: ms };
  }

  /** Keep the current viewing angle but move the target (authored coordinates). */
  retarget(target: THREE.Vector3, ms = 500): void {
    const tTo = this.toWorld(target);
    const offset = this.camera.position.clone().sub(this.controls.target);
    this.tween = { from: this.camera.position.clone(), to: tTo.clone().add(offset), tFrom: this.controls.target.clone(), tTo, start: performance.now(), dur: ms };
  }

  private frame(): void {
    const tweening = this.tween !== null;
    if (this.tween) {
      const t = Math.min(1, (performance.now() - this.tween.start) / this.tween.dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(this.tween.from, this.tween.to, e);
      this.controls.target.lerpVectors(this.tween.tFrom, this.tween.tTo, e);
      if (t >= 1) this.tween = null;
    }
    // Damping keeps the camera moving after the pointer is released: update() reports it.
    const moved = this.controls.update();
    const now = performance.now();
    const urgent = moved || tweening || this.framesDue > 0 || now < this.warmUntil;
    const motion = this.motionDue && now - this.lastDraw >= MOTION_FRAME_MS - FRAME_SLACK_MS;
    if (!urgent && !motion) return;
    this.framesDue = Math.max(0, this.framesDue - 1);
    this.motionDue = false;
    this.lastDraw = now;
    this.backdrop.position.z = this.camera.position.z >= this.controls.target.z ? -900 : 900;
    this.view?.setCameraZ(this.world.worldToLocal(this.scratch.copy(this.camera.position)).z);
    this.onFrame?.();
    this.renderer.render(this.scene, this.camera);
    // The label renderer walks the whole scene (and its matrices) every call: skip it when empty.
    if (this.labelObjects.length) this.labels.render(this.scene, this.camera);
  }

  /** Part under a screen position (client coordinates), or null. */
  pick(clientX: number, clientY: number): { data: PartMeshData; point: THREE.Vector3 } | null {
    if (!this.view) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.view.pickables(), false);
    for (const h of hits) {
      if (!h.object.visible) continue;
      const mat = (h.object as THREE.Mesh).material as THREE.Material;
      if (mat.transparent && mat.opacity < 0.2) continue;
      return { data: h.object.userData as PartMeshData, point: h.point };
    }
    return null;
  }

  /** Show name labels on the parts of one note. */
  setLabels(items: { object: THREE.Object3D; local: THREE.Vector3; text: string }[]): void {
    for (const l of this.labelObjects) l.removeFromParent();
    this.labelObjects = items.map(({ object, local, text }) => {
      const div = document.createElement('div');
      div.className = 'part-label';
      div.textContent = text;
      const obj = new CSS2DObject(div);
      obj.position.copy(local);
      object.add(obj);
      return obj;
    });
    this.invalidate();
  }
}
