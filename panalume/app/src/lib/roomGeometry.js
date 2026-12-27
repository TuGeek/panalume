// Both tools save polygons in image coordinates, independent of card padding and scale.
export function rectangle([[x, y], [u, v]]) {
  return [[x, y], [u, y], [u, v], [x, v]];
}

export function validPolygon(points) {
  if (!Array.isArray(points) || points.length < 3 || !points.every(p =>
    Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && n >= 0 && n <= 1))) return false;
  return Math.abs(points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % points.length];
    return sum + x * v - y * u;
  }, 0)) > 1e-8;
}

// Place the badge inside even a concave room, along a wide horizontal slice.
export function badgePoint(points) {
  const heights = [...new Set(points.map(p => p[1]))].sort((a, b) => a - b);
  let best = -1, point;
  for (let i = 1; i < heights.length; i++) {
    const y = (heights[i - 1] + heights[i]) / 2;
    const xs = [];
    points.forEach(([x, a], j) => {
      const [u, b] = points[(j + 1) % points.length];
      if ((a < y) !== (b < y)) xs.push(x + (u - x) * (y - a) / (b - a));
    });
    xs.sort((a, b) => a - b);
    for (let j = 1; j < xs.length; j += 2) {
      const score = (xs[j] - xs[j - 1]) * (heights[i] - heights[i - 1]);
      if (score > best) {
        best = score;
        point = [(xs[j - 1] + xs[j]) / 2, y];
      }
    }
  }
  return point || points[0];
}

// Resolve taps in normalized image space, independent of CSS zoom and clipping.
export function regionAt(regions, x, y) {
  for (let k = regions.length - 1; k >= 0; k--) {
    const points = regions[k].points;
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[i], [u, v] = points[j];
      if ((b > y) !== (v > y) && x < a + (u - a) * (y - b) / (v - b)) inside = !inside;
    }
    if (inside) return regions[k];
  }
}
