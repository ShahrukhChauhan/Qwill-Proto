import type * as THREEType from 'three';
import { QWILL_BRAND, QWILL_PRODUCTS, type QwillProduct } from '../data/qwillCatalog';
import { clamp, formatINR, type PackScreenState } from '../utils/storefrontMath';

const BH = 100; // Base world height of every pack mesh before screen scaling (h / BH)
const DEG2RAD = Math.PI / 180;

export interface PackRenderSlot {
  productIndex: number;
  state: PackScreenState;
  slotOffsetK?: number; // present for hero packs so raycast knows k = j - pos
}

interface PackSlotMesh {
  root: THREEType.Group;
  pouchGroup: THREEType.Group;
  boxGroup: THREEType.Group;
  frontMat: THREEType.MeshPhysicalMaterial;
  backMat: THREEType.MeshPhysicalMaterial;
  sideMat: THREEType.MeshStandardMaterial;
  shadowMesh: THREEType.Mesh;
  shadowMat: THREEType.MeshBasicMaterial;
  activeProductIndex: number;
  slotOffsetK: number;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createShadowTexture(THREE: typeof THREEType): THREEType.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);
  ctx.setTransform(1, 0, 0, 2, 0, 0);
  const grad = ctx.createRadialGradient(64, 88, 4, 64, 88, 40);
  grad.addColorStop(0, 'rgba(30,18,40,0.55)');
  grad.addColorStop(1, 'rgba(30,18,40,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a rounded, subtly puffed stand-up pouch mesh with closed perimeter
 * and outward-facing UVs so neither front nor back text is reversed.
 */
function buildPouchGeometries(
  THREE: typeof THREEType,
  aspect: number
): {
  frontGeo: THREEType.BufferGeometry;
  backGeo: THREEType.BufferGeometry;
  rimGeo: THREEType.BufferGeometry;
} {
  const W = BH * aspect;
  const H = BH;
  const cols = 22;
  const rows = 28;
  const maxHalfDepth = 6.2;

  const puffZ = (u: number, v: number): number => {
    // Sealed edges around outer 5%
    const ex = clamp((Math.min(u, 1 - u) - 0.03) / 0.94, 0, 1);
    const ey = clamp((Math.min(v, 1 - v) - 0.035) / 0.93, 0, 1);
    const belly = Math.sin(Math.PI * ex) ** 0.72 * Math.sin(Math.PI * ey) ** 0.65;
    // Slight thicker bottom gusset swell
    const gusset = 0.8 + 0.35 * (1 - v);
    return maxHalfDepth * belly * gusset;
  };

  const buildFace = (isFront: boolean): THREEType.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const y = (v - 0.5) * H;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const xNorm = isFront ? u - 0.5 : 0.5 - u;
        const x = xNorm * W;
        const z = (isFront ? 1 : -1) * puffZ(u, v);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, b, e, a, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Sealed inner rim only spans opaque interior
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
  rimGeo.setIndex([]);

  return {
    frontGeo: buildFace(true),
    backGeo: buildFace(false),
    rimGeo,
  };
}

/**
 * Generates a subtle beveled carton-box silhouette for boxed SKUs (Chilean Walnuts).
 */
function buildBoxGeometries(
  THREE: typeof THREEType,
  aspect: number
): {
  frontGeo: THREEType.BufferGeometry;
  backGeo: THREEType.BufferGeometry;
  rimGeo: THREEType.BufferGeometry;
} {
  const W = BH * aspect;
  const H = BH;
  const halfD = 2.6;

  const frontGeo = new THREE.PlaneGeometry(W, H, 1, 1);
  frontGeo.translate(0, 0, halfD);

  const backGeo = new THREE.PlaneGeometry(W, H, 1, 1);
  backGeo.rotateY(Math.PI);
  backGeo.translate(0, 0, -halfD);

  // Subtle recessed inner spine that stays strictly within the carton's opaque interior
  const positions: number[] = [];
  const indices: number[] = [];
  const addQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number]
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const x0 = -W * 0.28;
  const x1 = W * 0.28;
  const y0 = -H * 0.34;
  const y1 = H * 0.34;
  addQuad([x1, y0, halfD], [x1, y0, -halfD], [x1, y1, -halfD], [x1, y1, halfD]);
  addQuad([x0, y0, -halfD], [x0, y0, halfD], [x0, y1, halfD], [x0, y1, -halfD]);
  addQuad([x0, y1, halfD], [x1, y1, halfD], [x1, y1, -halfD], [x0, y1, -halfD]);
  addQuad([x0, y0, -halfD], [x1, y0, -halfD], [x1, y0, halfD], [x0, y0, halfD]);

  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rimGeo.setIndex(indices);
  rimGeo.computeVertexNormals();

  return { frontGeo, backGeo, rimGeo };
}

/**
 * Draws a crisp editorial Qwill product information panel for products without a rear label photo.
 */
async function createEditorialBackCanvas(product: QwillProduct): Promise<HTMLCanvasElement> {
  try {
    await Promise.all([
      document.fonts.load('400 28px "Archivo Black"'),
      document.fonts.load('400 16px "DM Mono"'),
      document.fonts.load('500 16px "DM Mono"'),
      document.fonts.load('700 18px "Inter"'),
    ]);
  } catch {
    // Proceed cleanly if font API is limited
  }

  const w = product.frontWidth;
  const h = product.frontHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rounded carton-card panel matching product silhouette
  const pad = 28;
  const r = 42;
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
  ctx.fillStyle = '#fbf6f2';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#5c2623';
  ctx.stroke();

  // Header band
  ctx.fillStyle = '#5c2623';
  ctx.beginPath();
  ctx.roundRect(pad + 18, pad + 18, w - (pad + 18) * 2, 118, 24);
  ctx.fill();

  ctx.fillStyle = '#fbf6f2';
  ctx.font = '800 38px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('QWILL DRY FRUITS', pad + 48, pad + 82);

  ctx.font = '500 20px "DM Mono", monospace';
  ctx.fillStyle = '#e4baa1';
  ctx.fillText('PRODUCT INFORMATION PANEL', pad + 48, pad + 114);

  // Title
  ctx.fillStyle = '#201a20';
  ctx.font = '400 54px "Archivo Black", sans-serif';
  const words = product.heroTitle.split(' ');
  let ty = pad + 220;
  for (const word of words) {
    ctx.fillText(word, pad + 44, ty);
    ty += 62;
  }

  // Verified SKU & Weight row
  const v = product.variants[0];
  ctx.font = '500 26px "DM Mono", monospace';
  ctx.fillStyle = '#5c2623';
  ctx.fillText(
    `${product.officialTitle.toUpperCase()}  ·  ${v.weightLabel.toUpperCase()}`,
    pad + 44,
    ty + 22
  );

  ctx.font = '700 42px "Inter", sans-serif';
  ctx.fillStyle = '#201a20';
  ctx.fillText(formatINR(v.priceMinor), pad + 44, ty + 82);

  // Divider
  ctx.strokeStyle = 'rgba(32, 26, 32, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad + 44, ty + 116);
  ctx.lineTo(w - pad - 44, ty + 116);
  ctx.stroke();

  // Verified source highlights
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillStyle = '#5c2623';
  ctx.fillText('VERIFIED SOURCE FACTS', pad + 44, ty + 162);

  ctx.font = '500 25px "Inter", sans-serif';
  ctx.fillStyle = '#201a20';
  let ly = ty + 212;
  const maxWidth = w - (pad + 44) * 2;

  for (const fact of product.highlights) {
    const tokens = fact.split(' ');
    let line = '• ';
    for (const token of tokens) {
      const testLine = line + token + ' ';
      if (ctx.measureText(testLine).width > maxWidth) {
        ctx.fillText(line.trimEnd(), pad + 44, ly);
        ly += 34;
        line = '  ' + token + ' ';
      } else {
        line = testLine;
      }
    }
    if (line.trim()) {
      ctx.fillText(line.trimEnd(), pad + 44, ly);
      ly += 48;
    }
  }

  // Footer source URL note
  ctx.font = '400 20px "DM Mono", monospace';
  ctx.fillStyle = 'rgba(32, 26, 32, 0.68)';
  ctx.fillText('SOURCE: QWILL.CO.IN', pad + 44, h - pad - 48);

  return canvas;
}

export class PackStage {
  private canvas: HTMLCanvasElement;
  private THREE!: typeof THREEType;
  private renderer!: THREEType.WebGLRenderer;
  private scene!: THREEType.Scene;
  private camera!: THREEType.PerspectiveCamera;
  private raycaster!: THREEType.Raycaster;
  private pmremGenerator?: THREEType.PMREMGenerator;
  private envRT?: THREEType.WebGLRenderTarget;
  private shadowTex!: THREEType.CanvasTexture;
  private frontTextures: THREEType.Texture[] = [];
  private backTextures: THREEType.Texture[] = [];
  private pool: PackSlotMesh[] = [];
  private pouchGeos: Map<number, ReturnType<typeof buildPouchGeometries>> = new Map();
  private boxGeos: Map<number, ReturnType<typeof buildBoxGeometries>> = new Map();
  private maxAniso = 1;
  private isSoftwareGl = false;
  private disposed = false;
  private renderBusy = false;
  private renderDirty = false;
  private timerId = 0;
  private vw = 1440;
  private vh = 900;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  async init(): Promise<boolean> {
    try {
      this.isSoftwareGl = detectSoftwareGl();

      const [THREEMod, RoomEnvMod] = await Promise.all([
        import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'),
        import(
          /* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js'
        ),
      ]);
      if (this.disposed) return false;

      this.THREE = THREEMod as typeof THREEType;
      const THREE = this.THREE;
      const { RoomEnvironment } = RoomEnvMod as {
        RoomEnvironment: new () => THREEType.Scene;
      };

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !this.isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.NoToneMapping;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 10, 8000);
      this.raycaster = new THREE.Raycaster();

      // Studio environment + lighting per §5
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRT.texture;
      if (typeof (roomEnv as { dispose?: () => void }).dispose === 'function') {
        (roomEnv as { dispose: () => void }).dispose();
      }
      this.pmremGenerator.dispose();

      this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
      keyLight.position.set(-0.6, 0.9, 1.4);
      this.scene.add(keyLight);

      this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
      this.shadowTex = createShadowTexture(THREE);

      // Load all official front & back textures + build shared geometries per product
      await this.loadProductAssets();
      if (this.disposed) return false;

      // Build pool of 12 packs (11 hero arc slots + 1 traveller)
      this.buildPool(12);
      this.resize(window.innerWidth, window.innerHeight);
      return true;
    } catch {
      return false;
    }
  }

  private async loadImageTexture(src: string): Promise<THREEType.Texture> {
    const THREE = this.THREE;
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.maxAniso;
        tex.needsUpdate = true;
        resolve(tex);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  private async loadProductAssets(): Promise<void> {
    const THREE = this.THREE;
    await Promise.all(
      QWILL_PRODUCTS.map(async (p, idx) => {
        const frontTex = await this.loadImageTexture(p.frontSrc);
        this.frontTextures[idx] = frontTex;
        this.backTextures[idx] = frontTex;

        if (p.silhouette === 'box') {
          this.boxGeos.set(idx, buildBoxGeometries(THREE, p.aspect));
        } else {
          this.pouchGeos.set(idx, buildPouchGeometries(THREE, p.aspect));
        }
      })
    );

    // Load verified rear labels & editorial carton panel asynchronously without blocking hero first-paint
    void Promise.all(
      QWILL_PRODUCTS.map(async (p, idx) => {
        if (this.disposed) return;
        const tex = p.backSrc
          ? await this.loadImageTexture(p.backSrc)
          : (() => {
              return createEditorialBackCanvas(p).then((panelCanvas) => {
                const backTex = new THREE.CanvasTexture(panelCanvas);
                backTex.colorSpace = THREE.SRGBColorSpace;
                backTex.anisotropy = this.maxAniso;
                backTex.needsUpdate = true;
                return backTex;
              });
            })();
        const resolved = await tex;
        if (this.disposed) {
          resolved.dispose();
          return;
        }
        this.backTextures[idx] = resolved;
        for (const slot of this.pool) {
          if (slot.activeProductIndex === idx) {
            slot.backMat.map = resolved;
            slot.backMat.needsUpdate = true;
          }
        }
      })
    );
  }

  private buildPool(count: number): void {
    const THREE = this.THREE;
    const defaultPouch = this.pouchGeos.get(1) ?? buildPouchGeometries(THREE, 649 / 1024);
    const defaultBox = this.boxGeos.get(4) ?? buildBoxGeometries(THREE, 862 / 1024);

    for (let i = 0; i < count; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const frontMat = new THREE.MeshPhysicalMaterial({
        map: this.frontTextures[1],
        transparent: true,
        alphaTest: 0.5,
        roughness: 0.45,
        metalness: 0,
        clearcoat: 0.5,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.42,
      });

      const backMat = new THREE.MeshPhysicalMaterial({
        map: this.backTextures[1],
        transparent: true,
        alphaTest: 0.5,
        roughness: 0.45,
        metalness: 0,
        clearcoat: 0.5,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.42,
      });

      const sideMat = new THREE.MeshStandardMaterial({
        color: 0x5c2623,
        roughness: 0.65,
        metalness: 0,
        transparent: true,
        opacity: 1,
      });

      const pouchGroup = new THREE.Group();
      const pouchFront = new THREE.Mesh(defaultPouch.frontGeo, frontMat);
      const pouchBack = new THREE.Mesh(defaultPouch.backGeo, backMat);
      const pouchRim = new THREE.Mesh(defaultPouch.rimGeo, sideMat);
      pouchGroup.add(pouchFront, pouchBack, pouchRim);

      const boxGroup = new THREE.Group();
      const boxFront = new THREE.Mesh(defaultBox.frontGeo, frontMat);
      const boxBack = new THREE.Mesh(defaultBox.backGeo, backMat);
      const boxRim = new THREE.Mesh(defaultBox.rimGeo, sideMat);
      boxGroup.add(boxFront, boxBack, boxRim);
      boxGroup.visible = false;

      const shadowGeo = new THREE.PlaneGeometry(1.25 * BH, 1.04 * BH);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.renderOrder = -1;

      root.add(pouchGroup, boxGroup);
      this.scene.add(shadowMesh);
      this.scene.add(root);

      this.pool.push({
        root,
        pouchGroup,
        boxGroup,
        frontMat,
        backMat,
        sideMat,
        shadowMesh,
        shadowMat,
        activeProductIndex: 1,
        slotOffsetK: 0,
      });
    }
  }

  resize(vw: number, vh: number): void {
    if (!this.renderer || this.disposed) return;
    this.vw = Math.max(1, vw);
    this.vh = Math.max(1, vh);
    const maxDpr = this.vw < 820 ? 1.75 : 2;
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.vw, this.vh, false);

    const D = clamp(1500 * Math.min(this.vw / 1440, this.vh / 900), 1000, 2200);
    const fov = 2 * Math.atan(this.vh / 2 / D) * (180 / Math.PI);
    this.camera.fov = fov;
    this.camera.aspect = this.vw / this.vh;
    this.camera.near = 10;
    this.camera.far = 4 * D;
    this.camera.position.set(0, 0, D);
    this.camera.updateProjectionMatrix();
  }

  render(slots: PackRenderSlot[]): void {
    if (!this.renderer || this.disposed) return;

    for (let i = 0; i < this.pool.length; i++) {
      const meshSlot = this.pool[i];
      const item = slots[i];
      if (!item || item.state.op <= 0.01) {
        meshSlot.root.visible = false;
        meshSlot.shadowMesh.visible = false;
        continue;
      }

      const { productIndex, state } = item;
      const product = QWILL_PRODUCTS[productIndex] ?? QWILL_PRODUCTS[1];
      meshSlot.slotOffsetK = item.slotOffsetK ?? 0;

      if (meshSlot.activeProductIndex !== productIndex) {
        meshSlot.activeProductIndex = productIndex;
        meshSlot.frontMat.map = this.frontTextures[productIndex];
        meshSlot.backMat.map = this.backTextures[productIndex];
        meshSlot.frontMat.needsUpdate = true;
        meshSlot.backMat.needsUpdate = true;

        if (product.silhouette === 'box') {
          meshSlot.pouchGroup.visible = false;
          meshSlot.boxGroup.visible = true;
          meshSlot.sideMat.color.setHex(0x5b2421);
        } else {
          meshSlot.boxGroup.visible = false;
          meshSlot.pouchGroup.visible = true;
          const g = this.pouchGeos.get(productIndex);
          if (g) {
            (meshSlot.pouchGroup.children[0] as THREEType.Mesh).geometry = g.frontGeo;
            (meshSlot.pouchGroup.children[1] as THREEType.Mesh).geometry = g.backGeo;
            (meshSlot.pouchGroup.children[2] as THREEType.Mesh).geometry = g.rimGeo;
          }
          meshSlot.sideMat.color.set(product.color).multiplyScalar(0.82);
        }
      }

      meshSlot.frontMat.opacity = state.op;
      meshSlot.backMat.opacity = state.op;
      meshSlot.sideMat.opacity = state.op;

      const scaleBase = state.h / BH;
      meshSlot.root.visible = true;
      meshSlot.root.position.set(state.x - this.vw / 2, this.vh / 2 - state.y, state.z);
      meshSlot.root.scale.set(scaleBase * state.sx, scaleBase * state.sy, scaleBase);
      meshSlot.root.rotation.order = 'ZYX';
      meshSlot.root.rotation.set(
        state.rx * DEG2RAD,
        state.ry * DEG2RAD,
        -state.rz * DEG2RAD
      );

      // Contact shadow placement per §5
      const ryCos = Math.max(0.3, Math.abs(Math.cos(state.ry * DEG2RAD)));
      meshSlot.shadowMesh.visible = state.shadow > 0.01;
      meshSlot.shadowMesh.position.set(
        state.x - this.vw / 2,
        this.vh / 2 - (state.y + 0.32 * state.h),
        state.z - 0.32 * state.h
      );
      meshSlot.shadowMesh.scale.set(
        scaleBase * product.aspect * ryCos * state.sx,
        scaleBase * state.sy,
        1
      );
      meshSlot.shadowMesh.rotation.set(0, 0, -state.rz * DEG2RAD);
      meshSlot.shadowMat.opacity = 0.5 * state.op * state.shadow;
    }

    if (this.isSoftwareGl) {
      if (this.renderBusy) {
        this.renderDirty = true;
        return;
      }
      this.renderBusy = true;
      this.renderer.render(this.scene, this.camera);
      this.afterSoftwareDraw(() => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed) {
          this.renderDirty = false;
          this.renderer.render(this.scene, this.camera);
        }
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private afterSoftwareDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (st === gl.UNSIGNALED) {
            this.timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.timerId = window.setTimeout(cb, 16);
          }
        };
        this.timerId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback
    }
    this.timerId = window.setTimeout(cb, 16);
  }

  /**
   * Raycasts viewport CSS coordinates against visible hero packs and returns the hit pack's slotOffsetK.
   */
  hitTestHeroPack(clientX: number, clientY: number): { slotOffsetK: number; productIndex: number } | null {
    if (!this.raycaster || !this.camera || this.disposed) return null;
    const ndc = new this.THREE.Vector2(
      (clientX / this.vw) * 2 - 1,
      -(clientY / this.vh) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    const targets: THREEType.Object3D[] = [];
    for (const slot of this.pool) {
      if (slot.root.visible) {
        targets.push(slot.pouchGroup.visible ? slot.pouchGroup : slot.boxGroup);
      }
    }
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return null;

    let obj: THREEType.Object3D | null = hits[0].object;
    while (obj) {
      const matched = this.pool.find((s) => s.root === obj);
      if (matched) {
        return {
          slotOffsetK: matched.slotOffsetK,
          productIndex: matched.activeProductIndex,
        };
      }
      obj = obj.parent;
    }
    return null;
  }

  dispose(): void {
    this.disposed = true;
    if (this.timerId) window.clearTimeout(this.timerId);
    for (const t of this.frontTextures) t?.dispose();
    for (const t of this.backTextures) t?.dispose();
    this.shadowTex?.dispose();
    this.envRT?.dispose();
    this.pouchGeos.forEach((g) => {
      g.frontGeo.dispose();
      g.backGeo.dispose();
      g.rimGeo.dispose();
    });
    this.boxGeos.forEach((g) => {
      g.frontGeo.dispose();
      g.backGeo.dispose();
      g.rimGeo.dispose();
    });
    for (const s of this.pool) {
      s.frontMat.dispose();
      s.backMat.dispose();
      s.sideMat.dispose();
      s.shadowMat.dispose();
      s.shadowMesh.geometry.dispose();
    }
    this.renderer?.dispose();
  }
}

export { QWILL_BRAND };
