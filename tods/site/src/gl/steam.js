import * as THREE from 'three';

// Wisps of steam above a hot drink: a soft noise field drifting upwards on two crossed planes.
export function makeSteam() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uAlpha; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        float t = uTime * 0.16;
        vec2 p = vUv;
        float sway = sin(p.y * 3.2 - t * 5.0) * 0.12 * p.y;
        float n = fbm(vec2((p.x + sway) * 3.0, p.y * 2.2 - t * 1.6));
        float wisp = smoothstep(0.48, 0.82, n);
        float across = smoothstep(0.0, 0.32, p.x) * smoothstep(1.0, 0.68, p.x);
        float along = smoothstep(0.0, 0.16, p.y) * smoothstep(1.0, 0.42, p.y);
        gl_FragColor = vec4(1.0, 0.985, 0.97, wisp * across * along * uAlpha * 0.85);
      }
    `
  });
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1.3, 2.4);
  geo.translate(0, 1.2, 0);
  const a = new THREE.Mesh(geo, mat);
  const b = new THREE.Mesh(geo, mat);
  b.rotation.y = Math.PI / 2;
  group.add(a, b);
  group.renderOrder = 10;
  return { group, mat };
}
