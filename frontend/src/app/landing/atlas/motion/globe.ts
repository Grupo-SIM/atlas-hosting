import * as THREE from "three";

/**
 * O globo da landing: uma esfera Three.js num canvas fixo atrás do conteúdo (relevo cinza sobre oceano azul-noite,
 * borda azul), com os pontos acesos das regiões. Câmera ortográfica em pixels de CSS: quem chama diz o centro e o
 * diâmetro na tela e qual latitude/longitude fica de frente.
 *
 * Texturas em `/landing/atlas/` (dados da NASA, as do exemplo de planeta do three.js): cor (só a luminância é usada),
 * relevo (normal map) e máscara de oceano.
 */

export interface Region {
  lat: number;
  lon: number;
}

export interface GlobeView {
  /** Centro na tela, em px de CSS. */
  cx: number;
  cy: number;
  /** Diâmetro em px de CSS. */
  d: number;
  /** O ponto de frente (graus). */
  lat: number;
  lon: number;
  /** Faixa vertical da tela (px de CSS) fora da qual não desenha. */
  clip?: { top: number; bottom: number };
}

const DEG = Math.PI / 180;

/** Ponto da esfera (raio 1) no espaço do `SphereGeometry` do three (u=0.5 é o meridiano de Greenwich, em +x). */
function surface(lat: number, lon: number, r = 1): THREE.Vector3 {
  const la = lat * DEG;
  const lo = lon * DEG;
  return new THREE.Vector3(
    r * Math.cos(la) * Math.cos(lo),
    r * Math.sin(la),
    -r * Math.cos(la) * Math.sin(lo)
  );
}

const GLOBE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vObj;
  void main() {
    vUv = uv;
    vObj = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLOBE_FRAG = /* glsl */ `
  uniform sampler2D uColor;
  uniform sampler2D uRelief;
  uniform sampler2D uMask;
  uniform mat3 uRot;
  uniform vec3 uLight;
  uniform vec3 uOcean;
  uniform vec3 uOceanLit;
  uniform vec3 uLandDark;
  uniform vec3 uLandLight;
  uniform vec3 uRim;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vObj;

  void main() {
    vec3 N = normalize(vObj);
    // Base tangente da esfera: leste e norte.
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5, 0.0, 0.0));
    vec3 B = normalize(cross(N, T));

    float ocean = texture2D(uMask, vUv).r;
    float land = 1.0 - smoothstep(0.35, 0.65, ocean);
    vec3 rel = texture2D(uRelief, vUv).xyz * 2.0 - 1.0;
    vec3 nObj = normalize(N + (T * rel.x - B * rel.y) * 1.6 * land);
    vec3 n = normalize(uRot * nObj);
    vec3 nGeo = normalize(uRot * N);

    float lum = dot(texture2D(uColor, vUv).rgb, vec3(0.299, 0.587, 0.114));
    vec3 landCol = mix(uLandDark, uLandLight, smoothstep(0.08, 0.62, lum));
    vec3 L = normalize(uLight);
    float diff = max(dot(n, L), 0.0);
    float diffGeo = max(dot(nGeo, L), 0.0);

    vec3 oceanCol = mix(uOcean, uOceanLit, pow(diffGeo, 1.4));
    vec3 col = mix(oceanCol * (0.45 + 0.7 * diffGeo), landCol * (0.2 + 0.85 * diff), land);

    // Brilho no oceano, de leve.
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    col += (1.0 - land) * pow(max(dot(nGeo, H), 0.0), 40.0) * 0.12 * uOceanLit;

    // O lado oposto à luz cai para o escuro (o globo some no fundo, como no modelo).
    col *= mix(0.32, 1.0, smoothstep(-0.25, 0.55, dot(nGeo, L)));

    // Borda: só um fio de atmosfera, mais claro do lado da luz.
    float fres = pow(1.0 - max(nGeo.z, 0.0), 3.2);
    col += uRim * fres * (0.08 + 0.3 * diffGeo);

    gl_FragColor = vec4(col * uFade, uFade);
  }
`;

const HALO_FRAG = /* glsl */ `
  uniform vec3 uRim;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    // Anel suave logo fora da borda (o disco tem raio 1 = 1/1.18 do quad).
    float edge = 1.0 / 1.18;
    float a = smoothstep(1.0, edge, r) * smoothstep(edge * 0.94, edge, r);
    gl_FragColor = vec4(uRim * a * 0.12 * uFade, a * 0.12 * uFade);
  }
`;

const HALO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOT_VERT = /* glsl */ `
  attribute float aLevel;
  uniform float uSize;
  uniform mat3 uRot;
  varying float vLevel;
  varying float vFace;
  void main() {
    vLevel = aLevel;
    vec3 n = normalize(uRot * normalize(position));
    vFace = smoothstep(0.0, 0.28, n.z);
    gl_PointSize = uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOT_FRAG = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uGlow;
  uniform float uFade;
  varying float vLevel;
  varying float vFace;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float core = smoothstep(0.2, 0.1, r);
    float glow = pow(max(1.0 - r, 0.0), 2.2);
    float a = (core + glow * 1.35) * vLevel * vFace * uFade;
    vec3 col = mix(uGlow, uCore, core);
    gl_FragColor = vec4(col * a, a);
  }
`;

export interface GlobeOptions {
  /** Pasta das texturas (sem barra no fim). */
  base: string;
  /** Celular/tela pequena: texturas menores e menos brilho. */
  light?: boolean;
}

export class Globe {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 20000);
  private root = new THREE.Group();
  private sphere: THREE.Mesh;
  private halo: THREE.Mesh;
  private dots: THREE.Points;
  private levels: Float32Array;
  private globeMat: THREE.ShaderMaterial;
  private haloMat: THREE.ShaderMaterial;
  private dotMat: THREE.ShaderMaterial;
  private regions: Region[];
  private width = 1;
  private height = 1;
  private fade = 0;
  private fadeTarget = 0;
  private disposed = false;
  private rot = new THREE.Matrix3();
  /** Pronto: texturas carregadas. */
  ready = false;

  constructor(
    canvas: HTMLCanvasElement,
    regions: Region[],
    private options: GlobeOptions
  ) {
    this.regions = regions;
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.camera.position.set(0, 0, 10000);
    this.camera.lookAt(0, 0, 0);

    const placeholder = new THREE.DataTexture(
      new Uint8Array([0, 0, 0, 255]),
      1,
      1
    );
    placeholder.needsUpdate = true;
    const c = (hex: string) => new THREE.Color(hex);
    this.globeMat = new THREE.ShaderMaterial({
      fragmentShader: GLOBE_FRAG,
      transparent: true,
      uniforms: {
        uColor: { value: placeholder },
        uFade: { value: 0 },
        uLandDark: { value: c("#2c3850") },
        uLandLight: { value: c("#b8c1cf") },
        uLight: { value: new THREE.Vector3(-0.55, 0.62, 0.72) },
        uMask: { value: placeholder },
        uOcean: { value: c("#071645") },
        uOceanLit: { value: c("#1f3d94") },
        uRelief: { value: placeholder },
        uRim: { value: c("#8fb0e8") },
        uRot: { value: this.rot },
      },
      vertexShader: GLOBE_VERT,
    });
    this.sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 128, 96),
      this.globeMat
    );

    this.haloMat = new THREE.ShaderMaterial({
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fragmentShader: HALO_FRAG,
      transparent: true,
      uniforms: {
        uFade: { value: 0 },
        uRim: { value: c("#3f7dff") },
      },
      vertexShader: HALO_VERT,
    });
    this.halo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.36, 2.36),
      this.haloMat
    );
    this.halo.position.z = -2;

    const pos = new Float32Array(regions.length * 3);
    regions.forEach((r, i) => {
      const p = surface(r.lat, r.lon, 1.004);
      pos.set([p.x, p.y, p.z], i * 3);
    });
    this.levels = new Float32Array(regions.length);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aLevel", new THREE.BufferAttribute(this.levels, 1));
    this.dotMat = new THREE.ShaderMaterial({
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fragmentShader: DOT_FRAG,
      transparent: true,
      uniforms: {
        uCore: { value: c("#f2f8ff") },
        uFade: { value: 0 },
        uGlow: { value: c("#4f9bff") },
        uRot: { value: this.rot },
        uSize: { value: 36 },
      },
      vertexShader: DOT_VERT,
    });
    this.dots = new THREE.Points(geo, this.dotMat);
    this.sphere.add(this.dots);

    this.root.add(this.halo);
    this.root.add(this.sphere);
    this.scene.add(this.root);
  }

  /** Carrega as texturas; o globo aparece com fade quando chegam. */
  async load(): Promise<void> {
    const loader = new THREE.TextureLoader();
    const get = (name: string) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        loader.load(`${this.options.base}/${name}`, resolve, undefined, reject);
      });
    const [color, relief, mask] = await Promise.all([
      get("terra-cor.jpg"),
      get("terra-relevo.jpg"),
      get("terra-mascara.jpg"),
    ]);
    if (this.disposed) return;
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    for (const t of [color, relief, mask]) {
      t.anisotropy = aniso;
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
    }
    this.globeMat.uniforms.uColor.value = color;
    this.globeMat.uniforms.uRelief.value = relief;
    this.globeMat.uniforms.uMask.value = mask;
    this.ready = true;
    this.fadeTarget = 1;
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
    this.dotMat.uniforms.uSize.value =
      (this.options.light ? 26 : 36) * Math.min(dpr, 2);
  }

  /** Brilho de cada ponto (0 apagado, 1 aceso, >1 mais forte). */
  setLevel(i: number, level: number) {
    if (this.levels[i] === level) return;
    this.levels[i] = level;
    (
      this.dots.geometry.getAttribute("aLevel") as THREE.BufferAttribute
    ).needsUpdate = true;
  }

  get regionCount() {
    return this.regions.length;
  }

  private apply(view: GlobeView) {
    const { cx, cy, d, lat, lon } = view;
    const r = d / 2;
    this.root.position.set(cx - this.width / 2, this.height / 2 - cy, 0);
    this.sphere.scale.setScalar(r);
    this.halo.scale.setScalar(r);
    this.sphere.rotation.set(lat * DEG, -(Math.PI / 2 + lon * DEG), 0, "XYZ");
    this.sphere.updateMatrixWorld();
    this.rot.setFromMatrix4(
      new THREE.Matrix4().extractRotation(this.sphere.matrixWorld)
    );
  }

  /** Onde o ponto `i` está na tela (px de CSS) com o globo em `view`, e se está de frente. */
  project(
    i: number,
    view: GlobeView
  ): { visible: boolean; x: number; y: number } {
    this.apply(view);
    const reg = this.regions[i];
    if (!reg) return { visible: false, x: 0, y: 0 };
    const p = surface(reg.lat, reg.lon, 1.004).applyMatrix4(
      this.sphere.matrixWorld
    );
    const facing = surface(reg.lat, reg.lon).applyMatrix3(this.rot).z > 0.15;
    return {
      visible: facing,
      x: p.x + this.width / 2,
      y: this.height / 2 - p.y,
    };
  }

  /** O globo em `view` aparece em algum pedaço da tela? */
  onScreen(view: GlobeView): boolean {
    const r = (view.d / 2) * 1.2;
    return (
      view.d > 0 &&
      view.cy + r > 0 &&
      view.cy - r < this.height &&
      view.cx + r > 0 &&
      view.cx - r < this.width
    );
  }

  /**
   * Desenha um quadro com o globo em cada uma das `views` (no celular, um por seção). `dt` em segundos (o fade de
   * entrada). Devolve se desenhou algo.
   */
  render(dt: number, views: GlobeView[]): boolean {
    this.fade += (this.fadeTarget - this.fade) * (1 - Math.exp(-dt / 0.35));
    if (Math.abs(this.fadeTarget - this.fade) < 0.002)
      this.fade = this.fadeTarget;
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    if (!this.ready) return false;
    this.globeMat.uniforms.uFade.value = this.fade;
    this.haloMat.uniforms.uFade.value = this.fade;
    this.dotMat.uniforms.uFade.value = this.fade;
    let drew = false;
    for (const view of views) {
      if (!this.onScreen(view)) continue;
      this.apply(view);
      const clip = view.clip;
      if (clip) {
        const top = Math.max(0, clip.top);
        const bottom = Math.min(this.height, clip.bottom);
        if (bottom <= top) continue;
        this.renderer.setScissor(
          0,
          this.height - bottom,
          this.width,
          bottom - top
        );
      }
      this.renderer.setScissorTest(Boolean(clip));
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
      drew = true;
    }
    this.renderer.setScissorTest(false);
    return drew;
  }

  dispose() {
    this.disposed = true;
    this.renderer.dispose();
    this.sphere.geometry.dispose();
    this.halo.geometry.dispose();
    this.dots.geometry.dispose();
    this.globeMat.dispose();
    this.haloMat.dispose();
    this.dotMat.dispose();
    for (const k of ["uColor", "uRelief", "uMask"] as const)
      (this.globeMat.uniforms[k].value as THREE.Texture | undefined)?.dispose();
  }
}
