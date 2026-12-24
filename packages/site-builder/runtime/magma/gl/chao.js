// O fundo do poço: chão de crosta de lava (placas de basalto com rachaduras em brasa, mais quentes perto da pedra e
// em quatro veios grandes em X), a pedra onde o Caio fica em pé e a parede de luz por fora do cilindro (é ela que
// brilha nas frestas e em volta do anel, visto de cima).
import * as THREE from 'three';
import { RAIO } from './poco.js';
import { coresDaBrasa } from './cores.js';

const RUIDO = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * ruido(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
  }
  // placas (Voronoi): x = distância ao centro da placa, y = distância à borda (onde ficam as rachaduras),
  // z = um número de 0 a 1 próprio de cada placa
  vec3 placas(vec2 x) {
    vec2 n = floor(x), f = fract(x);
    vec2 mg = vec2(0.0), mr = vec2(0.0);
    float md = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + hash2(n + g) - f;
      float d = dot(r, r);
      if (d < md) { md = d; mr = r; mg = g; }
    }
    float mb = 8.0;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 r = g + hash2(n + g) - f;
      vec2 dr = r - mr;
      if (dot(dr, dr) > 0.00001) mb = min(mb, dot(0.5 * (mr + r), normalize(dr)));
    }
    return vec3(sqrt(md), mb, hash(n + mg));
  }
  // a cor da brasa por intensidade: vermelho escuro → brasa → laranja claro (sem chegar ao amarelo)
  uniform vec3 uBrasaEscura;   // os dois extremos saem do token --brasa (gl/cores.js)
  uniform vec3 uBrasaQuente;
  vec3 brasa(float t, vec3 meio) {
    vec3 fundo = uBrasaEscura;
    vec3 quente = uBrasaQuente;
    return t < 0.5 ? mix(fundo, meio, t * 2.0) : mix(meio, quente, (t - 0.5) * 2.0);
  }
`;

const VERT = /* glsl */ `
  varying vec3 vMundo;
  varying vec3 vNormal;
  void main() {
    vec4 m = modelMatrix * vec4(position, 1.0);
    vMundo = m.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * m;
  }
`;

// O chão é caro (Voronoi e ruído em várias camadas por pixel) e não muda: é assado uma vez numa textura vista de
// cima, com a sala acesa, em duas versões (a brasa no fundo e no alto da pulsação). Por quadro, o chão só mistura as
// duas pela fase de cada ponto e acende com a luz da abertura. Cores guardadas em raiz (sqrt), para o escuro do
// basalto não virar degrau nos 8 bits.
const FRAG_CHAO_ASSA = /* glsl */ `
  uniform float uPulsa;    // 0 = fundo da pulsação, 1 = alto
  uniform vec3 uBrasa;
  varying vec2 vUv;
  ${RUIDO}
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * RAIO_;
    float r = length(p);
    float ang = atan(p.y, p.x);
    // crosta: placas grandes (uns 90 cm) com rachaduras finas por dentro, tudo deformado para não parecer grade
    vec2 w = p + vec2(fbm(p * 0.42 + 1.7), fbm(p * 0.42 - 4.3)) * 1.2;
    vec3 v = placas(w * 1.1);
    vec3 v2 = placas(w * 3.3 + 7.0);
    float aa = fwidth(v.y);
    float larg = 0.018 + 0.04 * fbm(p * 1.4 + 9.0);
    float fenda = 1.0 - smoothstep(larg - aa, larg + aa, v.y);
    float aa2 = fwidth(v2.y);
    float fina = (1.0 - smoothstep(0.012 - aa2, 0.012 + aa2, v2.y)) * (1.0 - smoothstep(0.02, 0.06, aa2));
    float aura = exp(-v.y * 9.0);
    // trechos da rachadura que já esfriaram, e placas mais quentes que outras
    float trecho = smoothstep(0.3, 0.62, fbm(p * 2.4 + 4.0));
    float placa = 0.45 + 0.55 * v.z;
    // calor: perto da pedra, nos quatro veios do X e em poças soltas; longe disso a crosta é fria
    float torto = ang + (fbm(p * 0.5 + 2.0) - 0.5) * 1.2;
    float xis = pow(abs(cos(2.0 * torto + 0.7)), 18.0) * exp(-r * 0.26) * smoothstep(0.9, 1.8, r);
    float centro = exp(-r * 0.8);
    float pocas = smoothstep(0.56, 0.8, fbm(p * 0.6 - 3.0));
    float pulsa = mix(0.72, 1.0, uPulsa);
    float calor = clamp(centro * 1.25 + xis * 0.95 + pocas * 0.28, 0.0, 1.0) * pulsa;
    // a luz que vaza por baixo da parede de cards aquece a beira do chão
    float beira = smoothstep(RAIO_ * 0.6, RAIO_ * 1.0, r);

    // basalto quase preto, cada placa com relevo (borda mais funda) e textura fina
    float grao = fbm(p * 2.2) * 0.6 + fbm(p * 8.0) * 0.4;
    float relevo = smoothstep(0.0, 0.3, v.y);
    float tom = (0.5 + grao * 0.9) * (0.55 + 0.45 * relevo);
    vec3 rocha = vec3(0.034, 0.025, 0.022) * tom;
    rocha += uBrasa * (0.06 * calor * placa + 0.05 * beira) * (0.5 + 0.5 * relevo);

    float rachas = max(fenda * mix(0.25, 1.0, trecho), fina * 0.5 * trecho) * placa;
    vec3 cor = rocha;
    cor += brasa(calor, uBrasa) * rachas * (0.14 + 1.15 * calor);
    cor += uBrasa * aura * placa * (calor * 0.32 + beira * 0.1);
    // alfa: o tom do basalto apagado (versão 0) e a fase da pulsação daquele ponto (versão 1)
    float extra = uPulsa < 0.5 ? tom / 1.6 : fbm(p * 0.7);
    gl_FragColor = vec4(sqrt(clamp(cor / 2.0, 0.0, 1.0)), extra);
  }
`.replaceAll('RAIO_', RAIO.toFixed(2));

const VERT_ASSA = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }
`;

const FRAG_CHAO = /* glsl */ `
  uniform float uLuz;
  uniform float uTempo;
  uniform sampler2D uBaixo;
  uniform sampler2D uAlto;
  varying vec3 vMundo;
  void main() {
    vec2 uv = vMundo.xz / (2.0 * RAIO_) + 0.5;
    vec4 a = texture2D(uBaixo, uv);
    vec4 b = texture2D(uAlto, uv);
    vec3 baixo = a.rgb * a.rgb * 2.0, alto = b.rgb * b.rgb * 2.0;
    float pulsa = 0.5 + 0.5 * sin(uTempo * 0.8 + b.a * 6.0);
    vec3 aceso = mix(baixo, alto, pulsa);
    vec3 apagado = vec3(0.034, 0.025, 0.022) * a.a * 1.6;
    // a brasa do chão cresce mais devagar que a luz no começo (o calor também dependia dela)
    gl_FragColor = vec4(mix(apagado, aceso, uLuz * (0.4 + 0.6 * uLuz)), 1.0);
    #include <colorspace_fragment>
  }
`.replaceAll('RAIO_', RAIO.toFixed(2));

// assa as duas versões (fundo e alto da pulsação) de uma malha numa textura de w × h
// fundo: uma malha desenhada antes, para os texels que a malha principal não cobre
function assa(renderer, geo, vert, frag, cores, w, h, fundo = null) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: { uPulsa: { value: 0 }, ...cores }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const cena = new THREE.Scene();
  for (const [g, ordem] of [[fundo, 0], [geo, 1]]) {
    if (!g) continue;
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = ordem;
    cena.add(m);
  }
  const cam = new THREE.Camera();
  const anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const alvos = [0, 1].map(pulsa => {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
    });
    rt.texture.anisotropy = anis;
    mat.uniforms.uPulsa.value = pulsa;
    const antes = renderer.getRenderTarget();
    const tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(rt);
    renderer.render(cena, cam);
    renderer.setRenderTarget(antes);
    renderer.toneMapping = tm;
    return rt;
  });
  mat.dispose();
  return alvos.map(rt => rt.texture);
}

// A pedra também não muda: assada uma vez sobre o próprio molde (as coordenadas uv da esfera), nas mesmas duas
// versões do chão. Por quadro, só a pulsação e a luz da abertura.
const FRAG_PEDRA_ASSA = /* glsl */ `
  uniform float uPulsa;
  uniform vec3 uBrasa;
  varying vec3 vMundo;
  varying vec3 vNormal;
  ${RUIDO}
  void main() {
    vec3 n = normalize(vNormal);
    // rachaduras em três projeções (de cima, de frente e de lado), misturadas pela normal; deformadas como o chão
    vec3 pe = vMundo * 2.6 + vec3(fbm(vMundo.xz * 1.3), fbm(vMundo.zy * 1.3 + 4.0), fbm(vMundo.xy * 1.3 - 2.0)) * 0.9;
    vec3 peso = pow(abs(n), vec3(4.0));
    peso /= peso.x + peso.y + peso.z;
    vec3 a = placas(pe.zy), b = placas(pe.xz + 3.0), c = placas(pe.xy - 5.0);
    float borda = a.y * peso.x + b.y * peso.y + c.y * peso.z;
    float placa = 0.45 + 0.55 * (a.z * peso.x + b.z * peso.y + c.z * peso.z);
    // o molde é muito mais fino que a tela: a borda da rachadura fica num texel e meio
    float aa = max(fwidth(borda), 0.004);
    float fenda = 1.0 - smoothstep(0.03 - aa, 0.03 + aa, borda);
    float aura = exp(-borda * 10.0);
    float trecho = smoothstep(0.3, 0.6, fbm(vMundo.xz * 4.0 + vMundo.y * 3.0));
    // mais quente embaixo, onde encosta no chão; o topo, onde o Caio pisa, mais frio
    float baixo = 1.0 - smoothstep(0.0, 0.26, vMundo.y);
    float pulsa = mix(0.7, 1.0, uPulsa);
    float calor = clamp(0.45 + 0.55 * baixo, 0.0, 1.0) * pulsa;
    float grao = fbm(vMundo.xz * 7.0 + vMundo.y * 5.0);
    float relevo = smoothstep(0.0, 0.25, borda);
    // luz de cima, fraca, e o reflexo da brasa do chão nas laterais
    float luzCima = 0.4 + 0.6 * max(n.y, 0.0);
    float tom = (0.5 + grao) * luzCima * (0.6 + 0.4 * relevo);
    vec3 cor = vec3(0.045, 0.033, 0.029) * tom;
    cor += uBrasa * 0.12 * (1.0 - max(n.y, 0.0));
    cor += brasa(calor, uBrasa) * fenda * mix(0.35, 1.0, trecho) * placa * (0.12 + 1.15 * calor);
    cor += uBrasa * aura * calor * placa * 0.3;
    gl_FragColor = vec4(sqrt(clamp(cor / 2.0, 0.0, 1.0)), tom / 1.6);
  }
`;

// desenha a malha aberta no molde: cada ponto vai para o seu uv, levando a posição e a normal do mundo
const VERT_MOLDE = /* glsl */ `
  varying vec3 vMundo;
  varying vec3 vNormal;
  void main() {
    vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  }
`;

const VERT_UV = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vMundo;
  void main() {
    vUv = uv;
    vec4 m = modelMatrix * vec4(position, 1.0);
    vMundo = m.xyz;
    gl_Position = projectionMatrix * viewMatrix * m;
  }
`;

const FRAG_PEDRA = /* glsl */ `
  uniform float uLuz;
  uniform float uTempo;
  uniform sampler2D uBaixo;
  uniform sampler2D uAlto;
  varying vec2 vUv;
  varying vec3 vMundo;
  void main() {
    // no molde da esfera, o u se espreme perto dos polos (o meio do topo, sob os pés do Caio) e salta na costura: o
    // nível de detalhe sai da derivada corrigida, senão o polo pega a média borrada da textura inteira
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    dx.x -= floor(dx.x + 0.5);
    dy.x -= floor(dy.x + 0.5);
    float aperto = sin(3.14159265 * vUv.y);
    dx.x *= aperto;
    dy.x *= aperto;
    vec4 a = textureGrad(uBaixo, vUv, dx, dy);
    vec3 baixo = a.rgb * a.rgb * 2.0;
    vec3 alto = textureGrad(uAlto, vUv, dx, dy).rgb;
    alto *= alto * 2.0;
    float pulsa = 0.5 + 0.5 * sin(uTempo * 1.1 + vMundo.x * 2.0);
    vec3 apagado = vec3(0.045, 0.033, 0.029) * a.a * 1.6;
    gl_FragColor = vec4(mix(apagado, mix(baixo, alto, pulsa), uLuz * (0.4 + 0.6 * uLuz)), 1.0);
    #include <colorspace_fragment>
  }
`;

const FRAG_PAREDE = /* glsl */ `
  uniform float uLuz;
  uniform float uTempo;
  uniform vec3 uBrasa;
  uniform vec3 uGrafite;
  uniform vec3 uEscuro;
  uniform vec3 uBrasaClara;
  varying vec3 vMundo;
  ${RUIDO}
  void main() {
    // a luz mora embaixo e vai sumindo para cima; manchas lentas para não ficar chapada
    float y = vMundo.y;
    float alto = 1.0 - smoothstep(1.6, 7.2, y);
    float baixo = smoothstep(-1.6, 0.2, y);
    float ang = atan(vMundo.z, vMundo.x);
    float mancha = 0.72 + 0.42 * fbm(vec2(ang * 2.0 + uTempo * 0.02, y * 0.25));
    // um ponto mais quente atrás do Caio, para quem olha da sala (direção -z)
    float da = atan(sin(ang + 1.5708), cos(ang + 1.5708));
    float atras = exp(-da * da * 2.6) * exp(-pow((y - 1.7) / 2.4, 2.0));
    float i = (alto * baixo * mancha * 0.75 + atras * 0.8) * uLuz;
    // antes de a luz acender, a parede é o grafite da página
    vec3 cor = mix(uGrafite, uEscuro, uLuz);
    cor += uBrasa * i;
    cor += uBrasaClara * pow(clamp(i - 0.7, 0.0, 1.0), 2.0) * 0.55;
    gl_FragColor = vec4(cor, 1.0);
    #include <colorspace_fragment>
  }
`;

// relevo da pedra: somas de senos em direções tortas (barato e sem costura)
const relevo = (x, y, z) =>
  Math.sin(x * 3.1 + z * 1.7) * 0.42 + Math.sin(z * 4.3 - x * 2.2 + y) * 0.3 + Math.sin(x * 7.9 + z * 6.1 - y * 2.0) * 0.16
  + Math.sin(x * 13.7 - z * 11.3 + y * 5.0) * 0.08 + Math.sin(z * 19.1 + x * 4.4) * 0.04;

export const TOPO_PEDRA = 0.3;

function pedraGeo() {
  // um monte baixo e largo: sobe rápido na borda e achata em cima, onde o Caio pisa (sem relevo bem no meio)
  const g = new THREE.SphereGeometry(1, 128, 64);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = relevo(x * 1.3, y * 1.3, z * 1.3);
    const meio = y > 0 ? Math.pow(y, 10) : 0;
    // contorno torto (um lobo maior para um lado) e encosta em degraus irregulares
    const lobo = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 2 + 0.6) + 0.07 * Math.sin(Math.atan2(z, x) * 5 - 1.1);
    const raio = (1 + n * 0.16 * (1 - meio)) * lobo;
    const py = y > 0 ? TOPO_PEDRA * (1 - Math.pow(1 - y, 1.8)) + n * 0.07 * y * (1 - meio) : y * 0.35;
    p.setXYZ(i, x * raio * 1.4, py, z * raio * 1.22);
  }
  g.computeVertexNormals();
  return g;
}

export function criaFundo({ renderer, brasa, grafite, escuro, celular }) {
  const grupo = new THREE.Group();
  const derivadas = coresDaBrasa(brasa);
  const uniforms = {
    uLuz: { value: 0 }, uTempo: { value: 0 }, uBrasa: { value: brasa },
    uGrafite: { value: grafite }, uEscuro: { value: escuro },
    uBrasaEscura: { value: derivadas.escura }, uBrasaQuente: { value: derivadas.quente }, uBrasaClara: { value: derivadas.clara },
  };

  const assaCores = { uBrasa: uniforms.uBrasa, uBrasaEscura: uniforms.uBrasaEscura, uBrasaQuente: uniforms.uBrasaQuente };
  // lado das texturas assadas: o celular tem a tela menor e menos memória
  const lado = celular ? 1024 : 2048;
  const plano = new THREE.PlaneGeometry(1, 1);
  const [baixo, alto] = assa(renderer, plano, VERT_ASSA, FRAG_CHAO_ASSA, assaCores, lado, lado);
  plano.dispose();
  const chao = new THREE.Mesh(
    new THREE.CircleGeometry(RAIO + 0.02, 128).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG_CHAO,
      uniforms: { uLuz: uniforms.uLuz, uTempo: uniforms.uTempo, uBaixo: { value: baixo }, uAlto: { value: alto } },
    }),
  );
  // ordem dos opacos: o que fica na frente primeiro, para o teste de profundidade poupar o que está atrás
  chao.renderOrder = 2;
  grupo.add(chao);

  const geoPedra = pedraGeo();
  // no topo do molde da esfera, entre as pontas dos triângulos do polo, sobram vãos sem malha; o fundo do molde
  // inteiro leva a cor do polo (o meio do topo da pedra, virado para cima)
  const polo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < polo.attributes.position.count; i++) {
    polo.attributes.position.setXYZ(i, 0, TOPO_PEDRA, 0);
    polo.attributes.normal.setXYZ(i, 0, 1, 0);
  }
  const [pBaixo, pAlto] = assa(renderer, geoPedra, VERT_MOLDE, FRAG_PEDRA_ASSA, assaCores, lado, lado / 2, polo);
  polo.dispose();
  const pedra = new THREE.Mesh(geoPedra, new THREE.ShaderMaterial({
    vertexShader: VERT_UV, fragmentShader: FRAG_PEDRA,
    uniforms: { uLuz: uniforms.uLuz, uTempo: uniforms.uTempo, uBaixo: { value: pBaixo }, uAlto: { value: pAlto } },
  }));
  pedra.position.y = 0.0;
  pedra.renderOrder = 1;
  grupo.add(pedra);

  // a parede de luz por fora do poço: um cilindro aberto, visto por dentro
  const parede = new THREE.Mesh(
    new THREE.CylinderGeometry(RAIO + 1.7, RAIO + 1.7, 11.5, 96, 1, true).translate(0, 3.9, 0),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_PAREDE, uniforms, side: THREE.BackSide }),
  );
  parede.renderOrder = 3;
  grupo.add(parede);

  // altura do topo da pedra, onde ficam os pés
  return { grupo, uniforms, topoPedra: TOPO_PEDRA };
}
