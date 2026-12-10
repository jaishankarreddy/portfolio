import * as THREE from 'three';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D uTexture;
  uniform sampler2D uDepth;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uHasDepth;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    
    // Read depth map or compute soft radial pseudo-depth fallback
    float depth = 0.5;
    if (uHasDepth > 0.5) {
      depth = texture2D(uDepth, uv).r;
    } else {
      vec2 center = uv - 0.5;
      depth = clamp(1.0 - length(center) * 1.15, 0.0, 1.0);
    }

    // Depth displacement vector with smooth hover factor
    float depthFactor = (depth - 0.5);
    vec2 offset = uMouse * depthFactor * 0.04 * uHover;

    // Chromatic dispersion (RGB split)
    float r = texture2D(uTexture, uv + offset * 1.16).r;
    float g = texture2D(uTexture, uv + offset * 1.0).g;
    float b = texture2D(uTexture, uv + offset * 0.84).b;

    gl_FragColor = vec4(r, g, b, 1.0);
  }
`;

export class DepthCard {
  constructor(container, imageSrc, depthSrc) {
    this.container = container;
    this.imageSrc = imageSrc;
    this.depthSrc = depthSrc;

    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);
    this.hover = 0;
    this.targetHover = 0;
    this.isDestroyed = false;

    this.init();
  }

  init() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const rect = this.container.getBoundingClientRect();
    this.width = rect.width || 400;
    this.height = rect.height || 260;
    this.renderer.setSize(this.width, this.height);

    const canvas = this.renderer.domElement;
    canvas.className = 'depth-card-canvas';
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.borderRadius = 'inherit';
    canvas.style.zIndex = '2';
    canvas.style.opacity = '0';
    canvas.style.transition = 'opacity 0.3s ease';

    this.container.appendChild(canvas);
    this.canvas = canvas;

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const placeholder = new THREE.DataTexture(new Uint8Array([20, 20, 24, 255]), 1, 1, THREE.RGBAFormat);
    placeholder.needsUpdate = true;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTexture: { value: placeholder },
        uDepth: { value: placeholder },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uHover: { value: 0 },
        uHasDepth: { value: 0.0 }
      }
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.scene.add(this.mesh);

    loader.load(this.imageSrc, (tex) => {
      if (this.isDestroyed) return;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      this.material.uniforms.uTexture.value = tex;
    });

    if (this.depthSrc) {
      loader.load(this.depthSrc, (tex) => {
        if (this.isDestroyed) return;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        this.material.uniforms.uDepth.value = tex;
        this.material.uniforms.uHasDepth.value = 1.0;
      });
    }

    this.bindEvents();
    this.render();
  }

  bindEvents() {
    this.onMouseEnter = () => {
      this.targetHover = 1.0;
      if (this.canvas) this.canvas.style.opacity = '1';
    };

    this.onMouseLeave = () => {
      this.targetHover = 0.0;
      this.targetMouse.set(0, 0);
      if (this.canvas) this.canvas.style.opacity = '0';
    };

    this.onMouseMove = (e) => {
      const rect = this.container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      this.targetMouse.x = (x - 0.5) * 2.0;
      this.targetMouse.y = -(y - 0.5) * 2.0;
    };

    this.container.addEventListener('mouseenter', this.onMouseEnter);
    this.container.addEventListener('mouseleave', this.onMouseLeave);
    this.container.addEventListener('mousemove', this.onMouseMove);
  }

  render() {
    if (this.isDestroyed) return;

    this.mouse.lerp(this.targetMouse, 0.1);
    this.hover += (this.targetHover - this.hover) * 0.1;

    this.material.uniforms.uMouse.value.copy(this.mouse);
    this.material.uniforms.uHover.value = this.hover;

    if (this.hover > 0.005) {
      this.renderer.render(this.scene, this.camera);
    }

    this.rafId = requestAnimationFrame(() => this.render());
  }

  destroy() {
    this.isDestroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.container.removeEventListener('mouseenter', this.onMouseEnter);
    this.container.removeEventListener('mouseleave', this.onMouseLeave);
    this.container.removeEventListener('mousemove', this.onMouseMove);
    if (this.canvas?.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
    this.renderer?.dispose();
    this.material?.dispose();
  }
}
