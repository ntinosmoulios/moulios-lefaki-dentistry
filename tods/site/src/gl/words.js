import * as THREE from 'three';

// The giant words behind the cookie in the Cookie Club story (SOFT, CHOCO, LOTUS …). They are drawn
// in the 3D layer, between the pink panel and the cookie, because the story's stage is held on screen
// in its own layer and a word in the page could not sit behind the 3D there.
export function makeWords(list, { color = '#ffe6ef', weight = 900 } = {}) {
  const group = new THREE.Group();
  const items = list.map((word) => {
    const c = document.createElement('canvas');
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: true, toneMapped: false, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = -1;
    mesh.visible = false;
    group.add(mesh);
    return { word, c, mat, mesh, aspect: 3 };
  });
  const draw = () => {
    items.forEach((it) => {
      const px = 360;
      const g0 = it.c.getContext('2d');
      g0.font = `${weight} ${px}px Rounded, "M PLUS Rounded 1c", system-ui, sans-serif`;
      const w = Math.ceil(g0.measureText(it.word).width + px * 0.2);
      const h = Math.ceil(px * 1.0);
      it.c.width = w; it.c.height = h;
      const g = it.c.getContext('2d');
      g.font = `${weight} ${px}px Rounded, "M PLUS Rounded 1c", system-ui, sans-serif`;
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = `${-px * 0.05}px`;
      g.fillText(it.word, w / 2, h * 0.54);
      it.aspect = w / h;
      if (it.mat.map) it.mat.map.dispose();
      const t = new THREE.CanvasTexture(it.c);
      t.colorSpace = THREE.SRGBColorSpace;
      it.mat.map = t;
      it.mat.needsUpdate = true;
    });
  };
  draw();
  // draw again once the page's rounded face has loaded
  if (document.fonts) document.fonts.load(`${weight} 100px Rounded`).then(draw).catch(() => {});
  return { group, items };
}
