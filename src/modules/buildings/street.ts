/**
 * The street as window glass sees it by day, for shaders that already have a sky
 * image to reflect.
 *
 * Nothing is drawn a second time. The mirrored line of sight is followed to a row
 * of houses across the street, which is made up on the spot: painted walls, dark
 * windows, a shaded walk along the shops, now and then a tree, and the road in
 * front. Because it is worked out from where the glass and the rider are, it
 * slides past like a real reflection. Above the roofs the glass keeps the sky.
 */
export const STREET = `
float streetHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/**
 * What the line 'way' from 'at' meets, on a wall that looks 'outward'. The colour is a share of the
 * sky's brightness, and w says how much of the sky it hides. 'blur' is how far one pixel turns the view.
 */
vec4 streetSeen(vec3 at, vec3 way, vec3 outward, vec3 sun, float eye, float blur) {
  const float ACROSS = 15.0;
  float off = max(dot(way, outward), 0.04);
  float far = ACROSS / off;
  float high = at.y - 3.0;
  float seen = high + way.y * far;
  float soft = (eye + far) * blur + 0.02;
  float roomy = 1.0 - smoothstep(90.0, 260.0, far);
  vec2 side = vec2(outward.z, -outward.x);
  // Road, and a strip of pale pavement on either side.
  float down = high / max(-way.y, 0.001);
  float road = 1.0 - smoothstep(-soft, soft, seen);
  float out_ = min(down * off, ACROSS);
  float paved = smoothstep(2.6, 2.9, abs(out_ - ACROSS * 0.5) - 2.2);
  vec3 ground = mix(vec3(0.25, 0.25, 0.26), vec3(0.50, 0.48, 0.45), paved);
  // One house, then its windows.
  float along = dot(at.xz + way.xz * far, side);
  float plot = along / 6.0;
  float house = floor(plot);
  vec2 key = vec2(house, floor(dot(outward.xz, vec2(3.0, 5.0)) + 0.5));
  float a = streetHash(key);
  float b = streetHash(key + 71.0);
  float roof = 8.5 + 3.6 * floor(a * 2.6) + 1.2 * b;
  vec3 paint = mix(vec3(0.74, 0.70, 0.60), vec3(0.62, 0.46, 0.34), smoothstep(0.35, 0.5, b));
  paint = mix(paint, vec3(0.40, 0.50, 0.50), smoothstep(0.62, 0.7, b));
  paint = mix(paint, vec3(0.72, 0.72, 0.70), smoothstep(0.8, 0.86, b));
  float fine = clamp(soft * 1.6, 0.0, 1.0);
  vec2 window = abs(fract(vec2(plot * 3.0, (seen - 4.0) / 3.5)) - vec2(0.5, 0.48));
  vec2 edge = vec2(soft * 0.5, soft * 0.3) + 0.02;
  float pane = (1.0 - smoothstep(0.27 - edge.x, 0.27 + edge.x, window.x)) * (1.0 - smoothstep(0.31 - edge.y, 0.31 + edge.y, window.y));
  pane = mix(pane, 0.33, fine) * smoothstep(3.9, 4.1, seen);
  // The covered walk is dark, and a beam runs above it.
  float walk = 1.0 - smoothstep(3.2 - soft, 3.2 + soft, seen);
  float lit = 0.42 + 0.5 * smoothstep(0.0, 0.25, -dot(sun, outward));
  vec3 row = paint * lit * (1.0 - 0.68 * pane) * (1.0 - 0.55 * walk);
  // A roof edge in its own shadow.
  row *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.5 + soft, roof - seen));
  float hides = 1.0 - smoothstep(roof - soft, roof + soft, seen);
  // Street trees stand nearer than the houses.
  float near = far * 0.66;
  vec2 crown = vec2(dot(at.xz + way.xz * near, side) / 13.0, high + way.y * near);
  float tree = streetHash(vec2(floor(crown.x), key.y + 9.0));
  vec2 from = vec2((fract(crown.x) - 0.5) * 13.0, (crown.y - 6.6) * 1.25);
  float ragged = 0.35 * sin(from.x * 3.1 + tree * 9.0) + 0.3 * sin(from.y * 4.3 + from.x * 2.0);
  float leaves = step(0.45, tree) * (1.0 - smoothstep(-0.5 - soft, 0.3 + soft, length(from) - 3.0 - 1.2 * tree + ragged));
  row = mix(row, vec3(0.13, 0.19, 0.07) * (0.7 + 0.5 * lit), leaves);
  hides = max(hides, leaves);
  // Along the wall everything runs together.
  vec3 all_ = mix(vec3(0.33, 0.31, 0.27), mix(row, ground, road), roomy);
  return vec4(all_, max(hides, road) * mix(0.75, 1.0, roomy));
}

/** Two faces of a pane send back about a tenth of the light head-on. A single surface, which is what three.js counts, sends back 0.04. Old panes lie at slightly different angles, so a little more is taken here. */
float paneGain(float facing) {
  float edge = pow(1.0 - clamp(facing, 0.0, 1.0), 5.0);
  return (0.15 + 0.85 * edge) / (0.04 + 0.96 * edge);
}
`;
