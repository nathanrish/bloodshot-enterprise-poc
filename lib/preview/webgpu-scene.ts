import * as THREE from "three/webgpu";
import {
  color,
  float,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  positionWorld,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import { canvasSize } from "@/lib/renderer";
import type { FilmParams, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/types";

export interface PreviewInput {
  productId: ProductId;
  params: FilmParams;
  frame: number;
  durationSec: number;
  aspect: string;
  longEdge?: number;
}

export interface StudioPreview {
  backend: "webgpu" | "webgl2";
  update: (input: PreviewInput) => void;
  dispose: () => void;
}

function lathe(points: [number, number][], segments = 64) {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
}

function bottleGeometry() {
  return lathe([
    [0.0, 0.0],
    [0.3, 0.0],
    [0.34, 0.06],
    [0.35, 0.55],
    [0.33, 0.78],
    [0.22, 0.96],
    [0.12, 1.08],
    [0.11, 1.22],
    [0.135, 1.28],
    [0.0, 1.28],
  ]);
}

function cupGeometry() {
  return lathe([
    [0.0, 0.0],
    [0.34, 0.0],
    [0.4, 0.04],
    [0.46, 0.18],
    [0.5, 0.62],
    [0.52, 0.78],
    [0.48, 0.8],
    [0.44, 0.62],
    [0.4, 0.2],
    [0.28, 0.12],
    [0.0, 0.12],
  ]);
}

function vialGeometry() {
  return lathe([
    [0.0, 0.0],
    [0.16, 0.0],
    [0.18, 0.05],
    [0.18, 0.52],
    [0.12, 0.62],
    [0.08, 0.7],
    [0.08, 0.82],
    [0.1, 0.86],
    [0.0, 0.86],
  ]);
}

export async function createStudioPreview(
  canvas: HTMLCanvasElement,
  aspect: string,
  longEdge = 640,
  forceWebGL = false,
): Promise<StudioPreview> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: false,
    forceWebGL,
  });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const backend: StudioPreview["backend"] =
    "isWebGPUBackend" in renderer.backend &&
    Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)
      ? "webgpu"
      : "webgl2";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1612);

  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 40);

  const albedo = uniform(new THREE.Color(0.22, 0.42, 0.36));
  const glaze = uniform(0.22);
  const roughness = uniform(0.4);
  const clearcoat = uniform(0.36);
  const tableWarmth = uniform(0.62);
  const logoOpacity = uniform(1);

  const ceramicNoise = mx_noise_float(positionWorld.mul(7.5));
  const productMaterial = new THREE.MeshPhysicalNodeMaterial({
    metalness: 0,
    ior: 1.46,
  });
  productMaterial.colorNode = albedo.mul(ceramicNoise.mul(0.05).add(1));
  productMaterial.roughnessNode = roughness.mul(0.55).add(glaze.mul(0.45)).clamp(0.04, 1);
  productMaterial.clearcoatNode = clearcoat;
  productMaterial.clearcoatRoughnessNode = glaze.clamp(0.04, 0.8);

  const glassMaterial = new THREE.MeshPhysicalNodeMaterial({
    metalness: 0,
    transmission: 0.72,
    thickness: 0.18,
    ior: 1.5,
    transparent: true,
  });
  glassMaterial.colorNode = albedo;
  glassMaterial.roughnessNode = glaze.clamp(0.02, 0.4);
  glassMaterial.clearcoatNode = clearcoat;
  glassMaterial.clearcoatRoughnessNode = glaze;

  const metalMaterial = new THREE.MeshPhysicalNodeMaterial({
    metalness: 1,
    roughness: 0.23,
  });
  metalMaterial.colorNode = color(0.76, 0.39, 0.122);

  const grain = mx_fractal_noise_float(
    positionWorld.mul(vec3(1.6, 0.3, 7.5)),
    4,
    2,
    0.5,
  );
  const tableMaterial = new THREE.MeshStandardNodeMaterial();
  const woodDark = color(0.22, 0.13, 0.07);
  const woodWarm = color(0.5, 0.3, 0.15);
  tableMaterial.colorNode = mix(woodDark, woodWarm, tableWarmth).mul(grain.mul(0.22).add(0.88));
  tableMaterial.roughnessNode = float(0.74);

  const wallMaterial = new THREE.MeshStandardNodeMaterial();
  wallMaterial.colorNode = color(0.42, 0.32, 0.22);
  wallMaterial.roughnessNode = float(0.9);

  const logoUv = uv().sub(0.5);
  const logoDist = logoUv.length();
  const logoRing = float(1).sub(logoDist.sub(0.32).abs().smoothstep(0.02, 0.05));
  const logoCore = float(1).sub(logoDist.smoothstep(0.08, 0.12));
  const logoMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  });
  logoMaterial.colorNode = color(0.94, 0.9, 0.82);
  logoMaterial.opacityNode = logoRing.max(logoCore).mul(logoOpacity);

  const bottle = new THREE.Mesh(bottleGeometry(), productMaterial);
  const cup = new THREE.Mesh(cupGeometry(), productMaterial);
  const vial = new THREE.Mesh(vialGeometry(), glassMaterial);
  const mark = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 24, 64), metalMaterial);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 24), productMaterial);
  ring.rotation.x = Math.PI / 2;
  mark.add(ring, core);
  mark.position.y = 0.55;

  const foot = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 16, 64), metalMaterial);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 0.03;

  for (const mesh of [bottle, cup, vial, ring, core, foot]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  const table = new THREE.Mesh(new THREE.CircleGeometry(6, 64), tableMaterial);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 5, 48, 1, true), wallMaterial);
  wall.position.y = 2.4;

  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), logoMaterial);

  scene.add(table, wall, bottle, cup, vial, mark, foot, logo);

  const hemi = new THREE.HemisphereLight(0xf2e6d4, 0x2a2118, 0.55);
  const key = new THREE.SpotLight(0xfff1dc, 18, 16, 0.55, 0.45, 1.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const fill = new THREE.PointLight(0xb9c7de, 6, 12, 1.6);
  const rim = new THREE.PointLight(0xffe2c4, 4, 10, 1.8);
  scene.add(hemi, key, key.target, fill, rim);
  key.target.position.set(0, 0.55, 0);

  const { width, height } = canvasSize(aspect, longEdge);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  let disposed = false;

  function apply(input: PreviewInput) {
    if (disposed) return;
    const kind = PRODUCTS[input.productId].kind;
    bottle.visible = kind === "bottle";
    cup.visible = kind === "cup";
    vial.visible = kind === "vial";
    mark.visible = kind === "mark";
    foot.visible = kind === "cup";
    logo.visible = kind !== "mark" && input.params.logo_opacity > 0.01;

    albedo.value.setRGB(input.params.albedo_r, input.params.albedo_g, input.params.albedo_b);
    glaze.value = input.params.glaze;
    roughness.value = input.params.roughness;
    clearcoat.value = input.params.clearcoat;
    tableWarmth.value = input.params.table_warmth;
    logoOpacity.value = input.params.logo_opacity;

    const fps = 60;
    const last = Math.max(1, Math.round(input.durationSec * fps) - 1);
    const t = last <= 0 ? 0 : input.frame / last;
    const orbit = ((input.params.orbit_deg * Math.PI) / 180) * (t - 0.5);
    const lift = 0.08 * Math.sin(t * Math.PI);
    const dist = kind === "mark" ? 2.6 : 3.05;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(12 / input.params.focal_mm));
    camera.position.set(Math.sin(orbit) * dist, 1.12 + lift, Math.cos(orbit) * dist);
    camera.lookAt(0, kind === "vial" ? 0.42 : 0.58, 0);
    camera.updateProjectionMatrix();

    key.position.set(input.params.key_x, 3.3, 2.1);
    key.intensity = 10 + input.params.key_intensity * 14;
    key.angle = 0.28 + input.params.key_width * 0.07;
    key.penumbra = Math.min(0.85, 0.2 + input.params.key_width * 0.1);
    fill.position.set(2.4, 2.1, -1.1);
    fill.intensity = 2 + input.params.fill_intensity * 8;
    rim.position.set(-1.6, 1.7, -2.4);
    rim.intensity = 2.4;
    renderer.toneMappingExposure = input.params.exposure;

    logo.position.copy(camera.position).add(
      new THREE.Vector3(0.72, 0.42, 0).applyQuaternion(camera.quaternion),
    );
    logo.quaternion.copy(camera.quaternion);

    renderer.render(scene, camera);
  }

  return {
    backend,
    update: apply,
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
      });
      productMaterial.dispose();
      glassMaterial.dispose();
      metalMaterial.dispose();
      tableMaterial.dispose();
      wallMaterial.dispose();
      logoMaterial.dispose();
      renderer.dispose();
    },
  };
}
