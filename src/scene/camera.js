const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function layoutCamera(theme, width, height) {
  const aspect = width / height;
  const cam = theme.camera;
  const profile = aspect < 1 ? cam.portrait : cam.landscape;
  const fit = cam.fit;
  const scale = clamp(fit.ref / aspect, fit.min, fit.max);
  const [px, py, pz] = profile.position;
  const [tx, ty, tz] = profile.target;
  return {
    position: [tx + (px - tx) * scale, py * (0.85 + 0.15 * scale), tz + (pz - tz) * scale],
    target: [tx, ty, tz],
    fov: profile.fov,
  };
}
