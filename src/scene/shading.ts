import {
  DepthTexture,
  FramebufferTexture,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Matrix4,
  NearestFilter,
  RGFormat,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type OrthographicCamera,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Mode } from './cameras'
import type { Quality } from './materials'

// Opposite pairs keep a still image centred as samples accumulate.
const offsets = [
  [-0.125, -0.375],
  [0.125, 0.375],
  [0.375, -0.125],
  [-0.375, 0.125],
]

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

// Use the actual projection, so a corner casts the same size shadow in both cameras.
const depth = /* glsl */ `
  varying vec2 vUv;
  uniform highp sampler2D depthMap;
  uniform mat4 inverseProjection;
  uniform float sampleIndex;
  vec3 positionAt(vec2 uv) {
    float z = texture2D(depthMap, uv).x;
    vec4 view = inverseProjection * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0);
    return view.xyz / view.w;
  }
`

const occlusion = /* glsl */ `
  ${depth}
  uniform int samples;
  uniform vec2 pixel;

  // Use the nearer neighbour at silhouettes instead of treating depth jumps as slopes.
  vec3 tangentAt(vec2 uv, vec3 center, vec2 stepUV) {
    vec3 a = positionAt(uv + stepUV) - center;
    vec3 b = center - positionAt(uv - stepUV);
    return abs(a.z) < abs(b.z) ? a : b;
  }

  void main() {
    vec2 uv = (floor(vUv / pixel + 0.001) + 0.5) * pixel;
    vec3 p = positionAt(uv);
    if (texture2D(depthMap, uv).x == 1.0) {
      gl_FragColor = vec4(0.0, p.z, 0.0, 1.0);
      return;
    }
    vec3 dx = tangentAt(uv, p, vec2(pixel.x, 0.0));
    vec3 dy = tangentAt(uv, p, vec2(0.0, pixel.y));
    vec3 normal = normalize(cross(dx, dy));
    float pitch = 2.0 * pixel.x * inverseProjection[0][0];
    if (inverseProjection[2][3] != 0.0) pitch *= -p.z;
    float radius = clamp(0.5 / pitch, 2.0, 128.0);
    // Rotate the spiral only while refining a stationary view.
    float seed = fract(dot(gl_FragCoord.xy, vec2(0.75487766, 0.5698403)));
    float angle = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.283;
    angle += sampleIndex * 2.39996;
    vec2 direction = vec2(cos(angle), sin(angle));
    float ao = 0.0;
    for (int i = 0; i < samples; ++i) {
      float f = (float(i) + seed) / float(samples);
      vec2 offset = round(direction * (1.5 + radius * f * f));
      vec3 d = positionAt(uv + offset * pixel) - p;
      float distance = max(0.0001, length(d));
      float cosine = dot(normal, d) / distance;
      ao += max(cosine - 0.05, 0.0) * (1.0 - smoothstep(0.10, 0.65, distance));
      direction = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * direction;
    }
    gl_FragColor = vec4(ao / float(samples), p.z, 0.0, 1.0);
  }
`

// Extract highlights in linear space before tone mapping. Four bilinear taps
// cover a 4x4 pixel block. Its mip levels provide progressively softer halos.
const highlights = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D colorMap;
  uniform vec2 pixel;
  vec3 bright(vec2 offset) {
    vec3 rgb = texture2D(colorMap, vUv + offset * pixel).rgb;
    return rgb * smoothstep(0.78, 1.85, max(max(rgb.r, rgb.g), rgb.b));
  }
  void main() {
    vec3 energy = bright(vec2(-1,-1)) + bright(vec2(1,-1))
                + bright(vec2(-1,1)) + bright(vec2(1,1));
    gl_FragColor = vec4(energy * 0.125, 1.0);
  }
`

const composite = /* glsl */ `
  ${depth}
  uniform sampler2D colorMap;
  uniform sampler2D aoMap;
  uniform sampler2D glowMap;
  uniform sampler2D previousColor;
  uniform bool interior;
  uniform float glowLevel;
  uniform vec2 aoSize;
  void main() {
    vec4 color = texture2D(colorMap, vUv);
    float viewZ = positionAt(vUv).z;
    float sum = 0.0;
    float weight = 0.001;
    vec2 center = vUv * aoSize;
    // Bilateral upsampling keeps the contact shadows off nearby outlines.
    for (int y = -1; y <= 2; ++y) {
      for (int x = -1; x <= 2; ++x) {
        vec2 point = floor(center - 0.5) + 0.5 + vec2(x, y);
        vec2 sampleAO = texture2D(aoMap, point / aoSize).rg;
        vec2 dv = point - center;
        float dz = (sampleAO.g - viewZ) * 20.0;
        float w = max(0.0, 1.0 - 0.21 * dot(dv, dv)) / (1.0 + dz * dz);
        sum += sampleAO.r * w;
        weight += w;
      }
    }
    float shadow = min(0.68, 2.55 * sum / weight);
    // Convert premultiplied linear light to display space without making the canvas opaque.
    gl_FragColor = vec4(color.rgb * (1.0 - shadow) / max(color.a, 0.0001), color.a);
    if (interior) {
      vec3 nearGlow = textureLod(glowMap, vUv, glowLevel).rgb;
      vec3 farGlow = textureLod(glowMap, vUv, glowLevel + 1.75).rgb;
      gl_FragColor.rgb += nearGlow * 0.085 + farGlow * 0.105;
      vec2 delta = vUv - 0.5;
      gl_FragColor.rgb *= 1.0 - 0.22 * dot(delta, delta);
    }
    #include <tonemapping_fragment>
    if (sampleIndex > 0.0) {
      vec4 previous = sRGBTransferEOTF(texelFetch(previousColor, ivec2(gl_FragCoord.xy), 0));
      gl_FragColor = mix(previous, gl_FragColor, 1.0 / (sampleIndex + 1.0));
    }
    #include <colorspace_fragment>
    gl_FragColor.rgb *= color.a;
  }
`

export class Shading {
  private readonly color = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthTexture: new DepthTexture(1, 1),
  })
  private readonly ao = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    format: RGFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  })
  private readonly glow = new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  })
  private readonly size = new Vector2()
  private readonly uniforms = {
    depthMap: { value: this.color.depthTexture },
    colorMap: { value: this.color.texture },
    aoMap: { value: this.ao.texture },
    glowMap: { value: this.glow.texture },
    previousColor: { value: null as FramebufferTexture | null },
    sampleIndex: { value: 0 },
    interior: { value: false },
    glowLevel: { value: 0 },
    inverseProjection: { value: new Matrix4() },
    pixel: { value: new Vector2() },
    aoSize: { value: new Vector2() },
    samples: { value: 12 },
  }
  private readonly estimate = this.pass(occlusion)
  private readonly extract = this.pass(highlights)
  private readonly output = this.pass(composite)
  private readonly quad = new FullScreenQuad()
  private readonly msaa: number

  constructor(private readonly renderer: WebGLRenderer) {
    const gl = renderer.getContext()
    // Some devices support float colour buffers only without multisampling.
    const samples: Int32Array | null =
      gl instanceof WebGL2RenderingContext && renderer.extensions.has('EXT_color_buffer_float')
        ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
        : null
    this.msaa = samples?.includes(4) ? 4 : 0
  }

  private pass(fragmentShader: string) {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    })
  }

  render(
    scene: Scene,
    camera: OrthographicCamera | PerspectiveCamera,
    quality: Quality,
    mode: Mode,
  ) {
    const renderer = this.renderer
    this.clearHistory()
    if (quality === 'mobile') {
      this.color.setSize(1, 1)
      this.ao.setSize(1, 1)
      this.glow.setSize(1, 1)
    }
    if (
      mode === 'plan' ||
      quality === 'mobile' ||
      !renderer.extensions.has('EXT_color_buffer_float')
    ) {
      renderer.render(scene, camera)
      return
    }
    const { x: w, y: h } = renderer.getDrawingBufferSize(this.size)
    const high = quality === 'high'
    const scale = high ? 1 : 0.5
    // Multisampled HDR at large drawing-buffer sizes can consume hundreds of MB.
    this.color.samples = w * h <= 2_300_000 ? this.msaa : 0
    this.color.setSize(w, h)
    this.ao.setSize(Math.ceil(w * scale), Math.ceil(h * scale))
    this.uniforms.pixel.value.set(1 / w, 1 / h)
    this.uniforms.aoSize.value.set(this.ao.width, this.ao.height)
    this.uniforms.samples.value = high ? 24 : 12
    this.uniforms.interior.value = mode === 'walk'
    if (mode === 'walk') {
      this.glow.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      this.uniforms.glowLevel.value = Math.max(0, Math.log2(Math.min(w, h) / 235))
    }
    this.draw(scene, camera)
  }

  private draw(scene: Scene, camera: OrthographicCamera | PerspectiveCamera) {
    const renderer = this.renderer
    this.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse)
    renderer.setRenderTarget(this.color)
    renderer.render(scene, camera)
    renderer.setRenderTarget(this.ao)
    this.quad.material = this.estimate
    this.quad.render(renderer)
    if (this.uniforms.interior.value) {
      renderer.setRenderTarget(this.glow)
      this.quad.material = this.extract
      this.quad.render(renderer)
    }
    renderer.setRenderTarget(null)
    this.quad.material = this.output
    this.quad.render(renderer)
  }

  private clearHistory() {
    this.uniforms.previousColor.value?.dispose()
    this.uniforms.previousColor.value = null
    this.uniforms.sampleIndex.value = 0
  }

  private capture(texture: FramebufferTexture) {
    // Three r182 may skip rebinding a cached texture. Explicitly select the copy destination.
    this.renderer.state.activeTexture(this.renderer.getContext().TEXTURE0)
    this.renderer.copyFramebufferToTexture(texture)
  }

  /** Accumulate one more sample of an unchanged walk view. Return whether more are needed. */
  refine(scene: Scene, camera: PerspectiveCamera) {
    const { previousColor, sampleIndex } = this.uniforms
    const { x: w, y: h } = this.size
    if (!previousColor.value) {
      // The browser discards the displayed framebuffer. Replay only the final composite
      // from the cached scene textures, avoiding any copies while the camera moves.
      this.quad.render(this.renderer)
      previousColor.value = new FramebufferTexture(w, h)
      this.capture(previousColor.value)
    }
    const [dx, dy] = offsets[sampleIndex.value++]
    const projection = camera.projectionMatrix
    projection.elements[8] += (2 * dx) / w
    projection.elements[9] += (2 * dy) / h
    camera.projectionMatrixInverse.copy(projection).invert()
    try {
      this.draw(scene, camera)
    } finally {
      camera.updateProjectionMatrix()
    }
    if (sampleIndex.value === offsets.length) {
      this.clearHistory()
      return false
    }
    this.capture(previousColor.value)
    return true
  }

  dispose() {
    this.clearHistory()
    this.color.dispose()
    this.ao.dispose()
    this.glow.dispose()
    this.estimate.dispose()
    this.extract.dispose()
    this.output.dispose()
    this.quad.dispose()
  }
}
