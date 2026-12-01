import * as THREE from 'three';

export function createParticles({ scene, reduceMotion }) {
  const particles = [];
  const confettiGeo = new THREE.PlaneGeometry(0.14, 0.14);
  const confettiMats = [0xff9fbc, 0xffd75e, 0x9fe3c3, 0x9fc8ff, 0xd3b3ff].map(
    (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
  );
  const dustGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xf3ecfa, transparent: true, opacity: 0.7 });

  function burst(origin) {
    const n = reduceMotion ? 16 : 90;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
      m.position.copy(origin);
      scene.add(m);
      particles.push({
        kind: 'confetti',
        m,
        v: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.2) * 5),
        spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 2.2 + Math.random() * 0.8,
        max: 3,
      });
    }
  }

  function dust(point) {
    if (reduceMotion) return;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(dustGeo, dustMat);
      m.position.copy(point);
      scene.add(m);
      particles.push({
        kind: 'dust',
        m,
        v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6),
        spin: new THREE.Vector3(),
        life: 0.5,
        max: 0.5,
      });
    }
  }

  function step(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.v.y -= (p.kind === 'dust' ? 1.5 : 9) * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.kind === 'dust') {
        p.m.scale.setScalar(Math.max(p.life / p.max, 0.001));
      } else {
        p.m.rotation.x += p.spin.x * dt;
        p.m.rotation.y += p.spin.y * dt;
      }
      if (p.life <= 0) {
        scene.remove(p.m);
        particles.splice(i, 1);
      }
    }
  }

  return { burst, dust, step };
}
