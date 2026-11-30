import { setSkySuppressed } from './sky.js?v=53';

/*
 * Home-screen moon.
 *
 * A single opaque WebGL canvas: pure black, one sphere carrying the real lunar
 * albedo map, tinted through the Vibe Finder crimson ramp. The moon turns
 * slowly and reacts to pointer/wheel parallax. No stars, no dust, no ambient
 * twinkling. sky.js remains as the 2D fallback and for survey/creation.
 */

const FOV = (48 * Math.PI) / 180;
const MOON_TEXTURE = 'img/moon/moon-map.webp?v=1';
const MOON_FALLBACK = 'img/moon/moon-1024.jpg?v=1';
const MOON_RADIUS = 5.15;
const MOON_CENTER = [0, -5.15, -4.5];
const MOON_BASE_SPIN = 3.1416;
const MOON_TILT = -0.46;
const MOON_SPIN_SPEED = 0.018;

const moonVertex = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aUv;
  uniform mat4 uModel;
  uniform mat4 uView;
  uniform mat4 uProjection;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vNormal = mat3(uModel) * aNormal;
    vUv = aUv;
    gl_Position = uProjection * uView * uModel * vec4(aPosition, 1.0);
  }
`;

const moonFragment = `
  precision highp float;
  uniform sampler2D uMoon;
  uniform vec3 uLight;
  varying vec2 vUv;
  varying vec3 vNormal;

  float lum(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 l = normalize(uLight);

    vec3 albedo = texture2D(uMoon, vUv).rgb;
    float base = lum(albedo);

    // A few neighbour taps give the crater rims a subtle relief without a
    // normal map: the light comes from the upper left of the sphere.
    float texelX = 1.0 / 2048.0;
    float texelY = 1.0 / 1024.0;
    float left = lum(texture2D(uMoon, vUv - vec2(texelX, 0.0)).rgb);
    float right = lum(texture2D(uMoon, vUv + vec2(texelX, 0.0)).rgb);
    float up = lum(texture2D(uMoon, vUv + vec2(0.0, texelY)).rgb);
    float down = lum(texture2D(uMoon, vUv - vec2(0.0, texelY)).rgb);
    float relief = (left - right) * 0.5 + (down - up) * 0.28;

    float diff = max(dot(n, l), 0.0);
    float shade = 0.30 + 0.74 * diff;
    float t = clamp(base * shade + relief * 0.8, 0.0, 1.0);

    vec3 shadow = vec3(0.025, 0.001, 0.008);
    vec3 wine   = vec3(0.220, 0.008, 0.045);
    vec3 light  = vec3(0.780, 0.070, 0.170);
    vec3 bright = vec3(0.970, 0.260, 0.340);
    vec3 high   = vec3(0.990, 0.520, 0.550);

    vec3 color;
    if (t < 0.30) {
      color = mix(shadow, wine, smoothstep(0.0, 0.30, t));
    } else if (t < 0.62) {
      color = mix(wine, light, smoothstep(0.30, 0.62, t));
    } else if (t < 0.84) {
      color = mix(light, bright, smoothstep(0.62, 0.84, t));
    } else {
      color = mix(bright, high, smoothstep(0.84, 1.0, t));
    }

    // A touch of desaturation keeps the surface lunar rather than neon, while
    // the ramp still carries the brand crimson.
    color = mix(color, vec3(dot(color, vec3(0.299, 0.587, 0.114))), 0.14);

    // Gentle limb darkening keeps the sphere readable against black.
    vec3 toCamera = normalize(vec3(0.0, 0.0, 1.0));
    float limb = 1.0 - smoothstep(0.55, 1.0, abs(dot(n, toCamera)));
    color *= 1.0 - limb * 0.38;

    gl_FragColor = vec4(color, 1.0);
  }
`;

function createProgram(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Moon shader:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Moon program:', gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

function createSphere(latitudeSegments = 56, longitudeSegments = 96) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let lat = 0; lat <= latitudeSegments; lat += 1) {
    const theta = (lat / latitudeSegments) * Math.PI;
    const y = Math.cos(theta);
    const ring = Math.sin(theta);
    for (let lon = 0; lon <= longitudeSegments; lon += 1) {
      const phi = (lon / longitudeSegments) * Math.PI * 2;
      const x = ring * Math.cos(phi);
      const z = ring * Math.sin(phi);
      positions.push(x, y, z);
      normals.push(x, y, z);
      uvs.push(lon / longitudeSegments, lat / latitudeSegments);
    }
  }

  for (let lat = 0; lat < latitudeSegments; lat += 1) {
    for (let lon = 0; lon < longitudeSegments; lon += 1) {
      const first = lat * (longitudeSegments + 1) + lon;
      const second = first + longitudeSegments + 1;
      indices.push(first, second, first + 1, second, second + 1, first + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

function identity(out) {
  out.fill(0);
  out[0] = 1;
  out[5] = 1;
  out[10] = 1;
  out[15] = 1;
  return out;
}

function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

function lookAt(out, eyeX, eyeY, eyeZ, centerX, centerY, centerZ) {
  let zx = eyeX - centerX;
  let zy = eyeY - centerY;
  let zz = eyeZ - centerZ;
  let length = Math.hypot(zx, zy, zz) || 1;
  zx /= length;
  zy /= length;
  zz /= length;

  let xx = zz;
  let xy = 0;
  let xz = -zx;
  length = Math.hypot(xx, xy, xz) || 1;
  xx /= length;
  xy /= length;
  xz /= length;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eyeX + xy * eyeY + xz * eyeZ);
  out[13] = -(yx * eyeX + yy * eyeY + yz * eyeZ);
  out[14] = -(zx * eyeX + zy * eyeY + zz * eyeZ);
  out[15] = 1;
  return out;
}

function multiply(out, a, b) {
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      out[column * 4 + row] =
        a[row] * b[column * 4] +
        a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] +
        a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}

function translationMatrix(out, x, y, z) {
  identity(out);
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}

function rotationXMatrix(out, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  identity(out);
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}

function rotationYMatrix(out, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  identity(out);
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}

function scaleMatrix(out, value) {
  identity(out);
  out[0] = value;
  out[5] = value;
  out[10] = value;
  return out;
}

export function initMoon3D() {
  const canvas = document.getElementById('home-cosmos');
  if (!canvas || typeof canvas.getContext !== 'function') return;

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return;

  const shell = document.querySelector('.page-shell');

  const state = {
    active: false,
    running: false,
    raf: 0,
    last: 0,
    spin: MOON_BASE_SPIN,
    dpr: 1,
    width: 1,
    height: 1,
    pointerX: 0,
    pointerY: 0,
    smoothX: 0,
    smoothY: 0,
    wheelTarget: 0,
    wheelOffset: 0,
    reduce: false,
  };

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => {
    const forced = document.documentElement.dataset.motion;
    if (forced === 'force') return false;
    if (forced === 'off') return true;
    return reduceQuery.matches;
  };
  state.reduce = isReduced();

  const moonProgram = createProgram(gl, moonVertex, moonFragment);
  if (!moonProgram) return;

  const sphere = createSphere();

  const makeBuffer = (data, target = gl.ARRAY_BUFFER) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return buffer;
  };

  const spherePosition = makeBuffer(sphere.positions);
  const sphereNormal = makeBuffer(sphere.normals);
  const sphereUv = makeBuffer(sphere.uvs);
  const sphereIndex = makeBuffer(sphere.indices, gl.ELEMENT_ARRAY_BUFFER);

  const moonTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, moonTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([48, 8, 18, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

  const uploadTexture = (image) => {
    gl.bindTexture(gl.TEXTURE_2D, moonTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (anisotropy) {
      const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max || 1));
    }
    if (state.reduce) drawFrame(0);
  };

  let fallbackTried = false;
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => uploadTexture(image);
  image.onerror = () => {
    if (fallbackTried) return;
    fallbackTried = true;
    image.src = MOON_FALLBACK;
  };
  image.src = MOON_TEXTURE;

  const locations = {
    position: gl.getAttribLocation(moonProgram, 'aPosition'),
    normal: gl.getAttribLocation(moonProgram, 'aNormal'),
    uv: gl.getAttribLocation(moonProgram, 'aUv'),
    model: gl.getUniformLocation(moonProgram, 'uModel'),
    view: gl.getUniformLocation(moonProgram, 'uView'),
    projection: gl.getUniformLocation(moonProgram, 'uProjection'),
    light: gl.getUniformLocation(moonProgram, 'uLight'),
    moon: gl.getUniformLocation(moonProgram, 'uMoon'),
  };

  const projection = new Float32Array(16);
  const view = new Float32Array(16);
  const moonModel = new Float32Array(16);
  const moonTransform = new Float32Array(16);
  const translation = new Float32Array(16);
  const rotation = new Float32Array(16);
  const tilt = new Float32Array(16);
  const spinTilt = new Float32Array(16);
  const scale = new Float32Array(16);

  function drawFrame(delta) {
    if (!gl) return;

    state.smoothX += (state.pointerX - state.smoothX) * Math.min(1, delta * 6 + 0.05);
    state.smoothY += (state.pointerY - state.smoothY) * Math.min(1, delta * 6 + 0.05);
    state.wheelOffset += (state.wheelTarget - state.wheelOffset) * Math.min(1, delta * 4 + 0.03);
    state.spin += delta * MOON_SPIN_SPEED;

    const cameraX = state.smoothX * 0.95;
    const cameraY = -state.smoothY * 0.55;
    const cameraZ = 7.4 - state.wheelOffset * 1.15;
    lookAt(view, cameraX, cameraY, cameraZ, 0, 0, 0);

    // Opaque black. The home screen has no starfield; the moon is the only
    // thing drawn on the canvas.
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    gl.useProgram(moonProgram);
    gl.uniformMatrix4fv(locations.projection, false, projection);
    gl.uniformMatrix4fv(locations.view, false, view);
    gl.uniform3f(locations.light, -0.34, 0.56, 0.76);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, moonTexture);
    gl.uniform1i(locations.moon, 0);

    translationMatrix(translation, MOON_CENTER[0], MOON_CENTER[1], MOON_CENTER[2]);
    rotationXMatrix(tilt, MOON_TILT);
    rotationYMatrix(rotation, state.spin);
    multiply(spinTilt, tilt, rotation);
    scaleMatrix(scale, MOON_RADIUS);
    multiply(moonTransform, translation, spinTilt);
    multiply(moonModel, moonTransform, scale);
    gl.uniformMatrix4fv(locations.model, false, moonModel);

    gl.bindBuffer(gl.ARRAY_BUFFER, spherePosition);
    gl.enableVertexAttribArray(locations.position);
    gl.vertexAttribPointer(locations.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereNormal);
    gl.enableVertexAttribArray(locations.normal);
    gl.vertexAttribPointer(locations.normal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereUv);
    gl.enableVertexAttribArray(locations.uv);
    gl.vertexAttribPointer(locations.uv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIndex);
    gl.drawElements(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0);
  }

  function frame(now) {
    if (!state.running) return;
    if (!state.last) state.last = now;
    const delta = Math.min((now - state.last) / 1000, 0.05);
    state.last = now;
    drawFrame(delta);
    state.raf = window.requestAnimationFrame(frame);
  }

  function start() {
    if (state.running || state.reduce) return;
    state.running = true;
    state.last = 0;
    state.raf = window.requestAnimationFrame(frame);
  }

  function stop() {
    state.running = false;
    if (state.raf) {
      window.cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = Math.max(window.innerWidth, 1);
    state.height = Math.max(window.innerHeight, 1);
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
    perspective(projection, FOV, state.width / state.height, 0.1, 120);
    if (!state.running) drawFrame(0);
  }

  function show() {
    if (!gl) return;
    state.active = true;
    state.wheelTarget = 0;
    state.wheelOffset = 0;
    if (shell) shell.classList.add('has-cosmos3d');
    canvas.classList.add('is-visible');
    setSkySuppressed(true);
    if (state.reduce) drawFrame(0);
    else start();
  }

  function hide() {
    state.active = false;
    stop();
    canvas.classList.remove('is-visible');
    if (shell) shell.classList.remove('has-cosmos3d');
    setSkySuppressed(false);
  }

  function onPointer(event) {
    if (!state.active) return;
    state.pointerX = (event.clientX / Math.max(state.width, 1) - 0.5) * 2;
    state.pointerY = (event.clientY / Math.max(state.height, 1) - 0.5) * 2;
  }

  function onTouch(event) {
    if (!state.active) return;
    const touch = event.touches[0];
    if (!touch) return;
    state.pointerX = (touch.clientX / Math.max(state.width, 1) - 0.5) * 2;
    state.pointerY = (touch.clientY / Math.max(state.height, 1) - 0.5) * 2;
  }

  function onWheel(event) {
    if (!state.active) return;
    if (shell?.dataset.activeScreen !== 'home') return;
    state.wheelTarget = Math.max(-1, Math.min(1, state.wheelTarget - event.deltaY * 0.00022));
  }

  function onVisibility() {
    if (document.hidden) {
      stop();
    } else if (state.active) {
      if (state.reduce) drawFrame(0);
      else start();
    }
  }

  function onReducedChange() {
    state.reduce = isReduced();
    if (state.reduce) {
      stop();
      drawFrame(0);
    } else if (state.active && !document.hidden) {
      start();
    }
  }

  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('orientationchange', resize, { passive: true });

  if (typeof reduceQuery.addEventListener === 'function') {
    reduceQuery.addEventListener('change', onReducedChange);
  } else if (typeof reduceQuery.addListener === 'function') {
    reduceQuery.addListener(onReducedChange);
  }

  window.addEventListener('vibefinder:screen', (event) => {
    if (event.detail?.screen === 'home') show();
    else hide();
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    hide();
    canvas.remove();
  });

  resize();

  if (shell?.dataset.activeScreen === 'home') show();
}
