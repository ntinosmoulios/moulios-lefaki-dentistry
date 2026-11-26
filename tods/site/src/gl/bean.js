import * as THREE from 'three';

// A roasted coffee bean: an ellipsoid, flatter at the front, with the S-shaped crease
// running down its face. Length is about 2 units, so scale 1 is a very big bean.
export function beanGeometry() {
  const geo = new THREE.SphereGeometry(1, 72, 56);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let shade = 1;
    let x = pos.getX(i) * 0.66, y = pos.getY(i), z = pos.getZ(i) * 0.5;
    if (z > 0) {
      z *= 0.78; // the flat face
      const centre = 0.07 * Math.sin(y * 2.6);
      const d = x - centre;
      const groove = Math.exp(-(d * d) / 0.0055) * (1 - Math.pow(Math.abs(y), 6));
      z -= 0.36 * groove;
      x += 0.035 * groove * Math.sign(d || 1);
      shade = 1 - 0.75 * groove; // the crease is darker
    }
    // a hand-roasted, not quite symmetric bean
    x *= 1 + 0.04 * Math.sin(y * 3.1 + 0.6);
    pos.setXYZ(i, x, y, z);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// a roasted surface: warm brown with fine mottling and a little oil sheen
function roastTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#5a3119';
  g.fillRect(0, 0, S, S);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 2600; i++) {
    const v = rnd();
    g.fillStyle = v > 0.6 ? 'rgba(130,78,40,0.22)' : 'rgba(30,14,6,0.28)';
    g.beginPath();
    g.ellipse(rnd() * S, rnd() * S, rnd() * 5 + 1, rnd() * 2 + 0.6, rnd() * 3, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function beanMaterial() {
  const map = roastTexture();
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 1.2,
    roughness: 0.38,
    clearcoat: 0.55,
    clearcoatRoughness: 0.32,
    sheen: 0.3,
    sheenColor: new THREE.Color('#c8875a'),
    envMapIntensity: 1.0
  });
}
