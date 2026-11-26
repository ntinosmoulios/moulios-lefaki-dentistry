import * as THREE from 'three';

// A Tod's cookie: a soft domed puck with an uneven edge. Its top wears the cookie from the
// shop window (chocolate drizzle and crushed hazelnuts), cleaned up into a studio picture
// with the Figma Weave connector and unwrapped into a top-down texture.

export function cookieGeometry() {
  const pts = [];
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(0.86, 0.0));
  pts.push(new THREE.Vector2(0.95, 0.025));
  pts.push(new THREE.Vector2(0.995, 0.08));
  pts.push(new THREE.Vector2(1.0, 0.15));
  pts.push(new THREE.Vector2(0.975, 0.21));
  const N = 18;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const r = 0.95 * (1 - t);
    const y = 0.22 + 0.17 * (1 - Math.pow(r / 0.95, 2.4));
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  pts[pts.length - 1].x = 0;
  const geo = new THREE.LatheGeometry(pts, 96);

  // an irregular, hand-made outline and a bumpy top
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const th = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const wobble = 1 + 0.045 * Math.sin(3 * th + 1.2) + 0.025 * Math.sin(7 * th + 0.4) + 0.012 * Math.sin(13 * th);
    x *= wobble; z *= wobble;
    if (y > 0.2) y += 0.035 * Math.sin(5 * th + r * 6) * Math.min(1, r * 1.6) + 0.02 * Math.sin(r * 14 + th * 2);
    pos.setXYZ(i, x, y, z);
    // planar projection from above: the decal circle sits at the middle of the texture;
    // the sides and the underside take the plain baked dough just outside it
    const ox = x / wobble, oz = z / wobble;
    if (y < 0.215) {
      // a small patch in the corner of the texture: nothing but baked dough
      uv.setXY(i, 0.03 + ox * 0.02, 0.03 + oz * 0.02);
    } else uv.setXY(i, 0.5 + ox * 0.44, 0.5 - oz * 0.44);
  }
  geo.computeVertexNormals();
  return geo;
}

export function cookieMaterial(map) {
  return new THREE.MeshStandardMaterial({
    map,
    roughnessMap: map, // dark chocolate reads glossy, dough reads matte
    roughness: 1.0,
    metalness: 0,
    bumpMap: map,
    bumpScale: 2.2,
    envMapIntensity: 0.9
  });
}
