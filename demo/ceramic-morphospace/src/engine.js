export function createEngine(THREE,data,scene,ceramicMaterial,cavityMaterial) {
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)); const mean=(a,s,e)=>a.slice(s,e).reduce((x,y)=>x+y,0)/(e-s);
const y480=Float64Array.from({length:240},(_,i)=>i/239); let vesselMesh=null,suggestionMesh=null,rimMesh=null,lipMesh=null,cavityMesh=null,innerWall=null; const suggestionMaterial=ceramicMaterial;
function splineSample(sourceHandles, sampleY) {
  const x = sourceHandles.map(item => item.y);
  const a = sourceHandles.map(item => item.w);
  const n = x.length;
  const h = new Float64Array(n - 1);
  const delta = new Float64Array(n - 1);
  const slope = new Float64Array(n);
  for (let i = 0; i < n - 1; i += 1) {
    h[i] = Math.max(1e-5, x[i + 1] - x[i]);
    delta[i] = (a[i + 1] - a[i]) / h[i];
  }
  const endpointSlope = (h0, h1, d0, d1) => {
    let value = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(value) !== Math.sign(d0)) value = 0;
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(value) > Math.abs(3 * d0)) value = 3 * d0;
    return value;
  };
  slope[0] = endpointSlope(h[0], h[1], delta[0], delta[1]);
  slope[n - 1] = endpointSlope(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  for (let i = 1; i < n - 1; i += 1) {
    if (delta[i - 1] === 0 || delta[i] === 0 || Math.sign(delta[i - 1]) !== Math.sign(delta[i])) {
      slope[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      slope[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  const output = new Float64Array(sampleY.length);
  let segment = 0;
  for (let k = 0; k < sampleY.length; k += 1) {
    const xx = clamp(sampleY[k], x[0], x[n - 1]);
    while (segment < n - 2 && xx > x[segment + 1]) segment += 1;
    while (segment > 0 && xx < x[segment]) segment -= 1;
    const interval = h[segment];
    const t = (xx - x[segment]) / interval;
    const t2 = t * t;
    const t3 = t2 * t;
    const value = (2 * t3 - 3 * t2 + 1) * a[segment]
      + (t3 - 2 * t2 + t) * interval * slope[segment]
      + (-2 * t3 + 3 * t2) * a[segment + 1]
      + (t3 - t2) * interval * slope[segment + 1];
    output[k] = Math.max(0.025, value);
  }
  return output;
}
function profileMetrics(widths) {
  let maxWidth = -Infinity;
  let maxIndex = 0;
  let neck = Infinity;
  for (let i = 0; i < widths.length; i += 1) {
    if (widths[i] > maxWidth) { maxWidth = widths[i]; maxIndex = i; }
    if (i >= 10 && i < 55) neck = Math.min(neck, widths[i]);
  }
  return {
    max_width_height_ratio: maxWidth,
    max_body_width_y_rel: maxIndex / 239,
    neck_body_ratio: neck / maxWidth,
    mouth_body_ratio: mean(widths, 0, 15) / maxWidth,
    foot_body_ratio: mean(widths, 220, 240) / maxWidth,
    upper_lower_width_ratio: mean(widths, 50, 115) / mean(widths, 150, 205),
  };
}

function shapeSpace(widths) {
  let maxWidth = -Infinity;
  for (const value of widths) maxWidth = Math.max(maxWidth, value);
  const centered = new Float64Array(widths.length);
  for (let i = 0; i < widths.length; i += 1) centered[i] = widths[i] / maxWidth - data.shape_space.mean[i];
  const scores = new Float64Array(7);
  for (let k = 0; k < 7; k += 1) {
    const component = data.shape_space.components[k];
    let sum = 0;
    for (let i = 0; i < centered.length; i += 1) sum += centered[i] * component[i];
    scores[k] = sum;
  }
  let squaredDistance = 0;
  for (let k = 0; k < 7; k += 1) squaredDistance += scores[k] ** 2 / data.shape_space.explained_variance[k];
  const distance = Math.sqrt(squaredDistance);
  const sorted = data.shape_space.empirical_distances_sorted;
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] <= distance) low = middle + 1;
    else high = middle;
  }
  const percentile = 100 * low / sorted.length;
  let label = 'FAMILIAR';
  if (percentile > 95) label = 'HIGHLY EXPLORATORY';
  else if (percentile > 80) label = 'EXPLORATORY';
  else if (percentile > 50) label = 'WITHIN EMPIRICAL RANGE';
  return { scores, distance, percentile, label };
}

function revolutionGeometry(widths, sampleY) {
  const ringCount = widths.length;
  const radialSegments = 96;
  const columns = radialSegments + 1;
  const positions = new Float32Array(ringCount * columns * 3);
  const normals = new Float32Array(ringCount * columns * 3);
  const indices = new Uint32Array((ringCount - 1) * radialSegments * 6);
  const radius = Float64Array.from(widths, value => value / 2);
  const vertical = Float64Array.from(sampleY, value => 1 - value);
  const slope = new Float64Array(ringCount);
  for (let i = 0; i < ringCount; i += 1) {
    const a = Math.max(0, i - 3);
    const b = Math.min(ringCount - 1, i + 3);
    const dy = vertical[b] - vertical[a];
    slope[i] = Math.abs(dy) > 1e-10 ? (radius[b] - radius[a]) / dy : 0;
  }
  let p = 0;
  let n = 0;
  for (let i = 0; i < ringCount; i += 1) {
    const inverseLength = 1 / Math.sqrt(1 + slope[i] ** 2);
    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = j / radialSegments * Math.PI * 2;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      positions[p++] = radius[i] * cosine;
      positions[p++] = vertical[i];
      positions[p++] = radius[i] * sine;
      normals[n++] = cosine * inverseLength;
      normals[n++] = -slope[i] * inverseLength;
      normals[n++] = sine * inverseLength;
    }
  }
  let q = 0;
  for (let i = 0; i < ringCount - 1; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * columns + j;
      const b = (i + 1) * columns + j;
      const c = (i + 1) * columns + j + 1;
      const d = i * columns + j + 1;
      indices[q++] = a; indices[q++] = d; indices[q++] = b;
      indices[q++] = b; indices[q++] = d; indices[q++] = c;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.normalizeNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function disposeMesh(mesh) {
  if (!mesh) return;
  scene.remove(mesh);
  mesh.geometry.dispose();
}
function shellGeometry(widths) {
  // Only the exterior is measured. Interior thickness is a display assumption.
  const r=widths.map(w=>w/2), thickness=Math.min(.009,Math.min(...r)*.22);
  const points=[new THREE.Vector2(0,0)];
  for(let i=239;i>=0;i--) points.push(new THREE.Vector2(r[i],1-i/239));
  const center=r[0]-thickness/2;
  for(let j=1;j<=12;j++){const a=j/12*Math.PI;points.push(new THREE.Vector2(center+thickness/2*Math.cos(a),1+thickness/2*Math.sin(a)));}
  for(let i=1;i<236;i++)points.push(new THREE.Vector2(Math.max(.001,r[i]-thickness),1-i/239));
  points.push(new THREE.Vector2(0,1-235/239));
  const g=new THREE.LatheGeometry(points,96);g.computeVertexNormals();return g;
}
function draw3D(widths) {
  const geometry=shellGeometry(widths);
  if(vesselMesh){vesselMesh.geometry.dispose();vesselMesh.geometry=geometry;}
  else {vesselMesh=new THREE.Mesh(geometry,ceramicMaterial);scene.add(vesselMesh);}
}

return {splineSample,shapeSpace,profileMetrics,draw3D};
}