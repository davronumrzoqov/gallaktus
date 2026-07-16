import * as THREE from 'three';

/**
 * KOINOT AI - 3D Cinematic Portfolio
 * 
 * A WebGL-powered portfolio website featuring:
 * - Dynamic 3D scene with procedural planets, nebulae, and space elements
 * - Scroll-driven camera navigation through 7 portfolio sections
 * - Multi-language support (EN, UZ, RU)
 * - Reduced motion support for accessibility
 * - Mobile-optimized WebGL rendering
 * - Interactive AI assistant widget
 * - Responsive design (mobile, tablet, desktop)
 * 
 * Main Components:
 * - SpaceEngine: THREE.js scene management and WebGL rendering
 * - Dynamic content rendering via i18n translations
 * - GSAP ScrollTrigger for scroll-based animations
 * - Responsive media queries for all device sizes
 */

/* ============================================================
   SHADERS & WEBGL MATERIALS
   ============================================================ */

const planetVertex = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main(){
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vPos = (modelMatrix * vec4(position,1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }
`;

const planetFragment = /* glsl */`
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec3 uLightDir;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPos;

  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0,0.0));
    float c = hash(i + vec2(0.0,1.0));
    float d = hash(i + vec2(1.0,1.0));
    vec2 u = f*f*(3.0-2.0*f);
    return mix(a,b,u.x) + (c-a)*u.y*(1.0-u.x) + (d-b)*u.x*u.y;
  }
  float fbm(vec2 p){
    float v = 0.0; float amp = 0.5;
    for(int i=0;i<6;i++){
      v += amp * noise(p);
      p *= 2.02;
      amp *= 0.55;
    }
    return v;
  }

  void main(){
    vec2 p = vUv * vec2(6.0, 3.0);
    float bands = sin(vUv.y * 18.0 + fbm(p + uTime*0.02) * 3.0);
    float turb = fbm(p * 1.4 + vec2(uTime*0.015, 0.0));
    float mixVal = smoothstep(0.0,1.0, (bands*0.5+0.5) * 0.6 + turb * 0.4);

    vec3 col = mix(uColorA, uColorB, mixVal);
    col = mix(col, uColorC, smoothstep(0.55,0.95, turb));

    float diff = max(dot(vNormal, normalize(uLightDir)), 0.0);
    diff = pow(diff, 0.85);
    float ambient = 0.18;
    vec3 lit = col * (ambient + diff * 1.05);

    float rim = 1.0 - max(dot(vNormal, vec3(0.0,0.0,1.0)), 0.0);
    rim = pow(rim, 3.0);

    gl_FragColor = vec4(lit + rim * uColorC * 0.25, 1.0);
  }
`;

const atmosphereVertex = /* glsl */`
  varying vec3 vNormal;
  void main(){
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const atmosphereFragment = /* glsl */`
  uniform vec3 uColor;
  varying vec3 vNormal;
  void main(){
    float intensity = pow(0.62 - dot(vNormal, vec3(0.0,0.0,1.0)), 3.2);
    gl_FragColor = vec4(uColor, 1.0) * intensity;
  }
`;

/* ============================================================
   SCENE ENGINE — 3D WebGL Rendering
    
   Manages THREE.js scene initialization, object creation,
   animation loops, and camera movement driven by scroll progress.
   Automatically scales particle counts and rendering quality
   based on device capabilities and user preferences.
   ============================================================ */

class SpaceEngine {
  constructor(canvas){
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.mouse = new THREE.Vector2(0,0);
    this.targetMouse = new THREE.Vector2(0,0);
    this.scrollProgress = 0;
    
    // Mobile detection for performance
    this.isMobile = window.innerWidth < 768 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isMobile,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05060d, 0.0019);

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth/window.innerHeight, 0.1, 4000);
    this.camera.position.set(0, 0, 60);

    this.camRig = { pos: new THREE.Vector3(0,0,60), look: new THREE.Vector3(0,0,0) };

    this.planetMats = [];
    this.spinPlanets = [];
    this.blinkLights = [];
    this.rockets = [];

    this._buildLights();
    this._buildStarfield();
    this._buildNebula();
    this._buildHeroPlanet();
    this._buildAboutPlanet();
    this._buildSkillsPlanet();
    this._buildProjectPlanets();
    this._buildTimelinePlanet();
    this._buildAchievementsPlanet();
    this._buildMeteors();
    this._buildDust();
    this._buildBlackhole();
    this._buildRockets();

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('mousemove', (e) => {
      this.targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.targetMouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    });
    window.addEventListener('touchmove', (e) => {
      if(!e.touches[0]) return;
      this.targetMouse.x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
      this.targetMouse.y = (e.touches[0].clientY / window.innerHeight) * 2 - 1;
    }, {passive:true});
  }

  _onResize(){
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _buildLights(){
    const ambient = new THREE.AmbientLight(0x445588, 0.5);
    this.scene.add(ambient);

    this.keyLight = new THREE.DirectionalLight(0xaecbff, 2.2);
    this.keyLight.position.set(60, 30, 80);
    this.scene.add(this.keyLight);

    const rim = new THREE.PointLight(0xa06bff, 1.4, 400);
    rim.position.set(-80,-20,-40);
    this.scene.add(rim);
  }

  _buildStarfield(){
    const makeLayer = (count, spread, size, color, opacity) => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(count*3);
      for(let i=0;i<count;i++){
        const r = spread * (0.3 + Math.random()*0.7);
        const theta = Math.random()*Math.PI*2;
        const phi = Math.acos(2*Math.random()-1);
        positions[i*3] = r*Math.sin(phi)*Math.cos(theta);
        positions[i*3+1] = r*Math.sin(phi)*Math.sin(theta);
        positions[i*3+2] = r*Math.cos(phi);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
      const mat = new THREE.PointsMaterial({
        color, size, sizeAttenuation:true, transparent:true, opacity,
        depthWrite:false, blending: THREE.AdditiveBlending
      });
      const pts = new THREE.Points(geo, mat);
      this.scene.add(pts);
      return pts;
    };
    this.starsFar = makeLayer(6000, 1800, 1.4, 0xffffff, 0.6);
    this.starsMid = makeLayer(2500, 1000, 2.0, 0x9fc0ff, 0.8);
    this.starsNear = makeLayer(900, 500, 2.8, 0xffe9c4, 0.9);
  }

  _buildNebula(){
    const group = new THREE.Group();
    const colors = [0x5b8cff, 0xa06bff, 0x2a3a7a];
    const spriteMat = (color) => {
      const canvasTex = document.createElement('canvas');
      canvasTex.width = 256; canvasTex.height = 256;
      const ctx = canvasTex.getContext('2d');
      const grad = ctx.createRadialGradient(128,128,0,128,128,128);
      const c = new THREE.Color(color);
      grad.addColorStop(0, `rgba(${c.r*255},${c.g*255},${c.b*255},0.45)`);
      grad.addColorStop(1, `rgba(${c.r*255},${c.g*255},${c.b*255},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0,0,256,256);
      const tex = new THREE.CanvasTexture(canvasTex);
      return new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending});
    };
    for(let i=0;i<18;i++){
      const mat = spriteMat(colors[i % colors.length]);
      const sprite = new THREE.Sprite(mat);
      const r = 300 + Math.random()*900;
      const theta = Math.random()*Math.PI*2;
      const y = (Math.random()-0.5) * 600;
      sprite.position.set(Math.cos(theta)*r, y, Math.sin(theta)*r - 200);
      const s = 250 + Math.random()*500;
      sprite.scale.set(s,s,1);
      group.add(sprite);
    }
    this.nebula = group;
    this.scene.add(group);
  }

  _makeSatelliteMesh(){
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({color:0xb9c2d6, roughness:0.4, metalness:0.7});
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7,0.7,1.1), bodyMat);
    g.add(body);
    const panelMat = new THREE.MeshStandardMaterial({color:0x2a5dc8, roughness:0.3, metalness:0.6, emissive:0x0a1840, emissiveIntensity:0.4});
    [-1,1].forEach(side=>{
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9,0.06,0.7), panelMat);
      panel.position.x = side*1.5;
      g.add(panel);
    });
    const dishMat = new THREE.MeshStandardMaterial({color:0xeeeeee, roughness:0.5, metalness:0.3});
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.3,0.25,12), dishMat);
    dish.rotation.x = Math.PI/2;
    dish.position.z = 0.75;
    g.add(dish);
    const lightMat = new THREE.MeshBasicMaterial({color:0xff4d4d});
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.06,8,8), lightMat);
    light.position.set(0.4,0.4,0);
    g.add(light);
    this.blinkLights.push({ mat: lightMat, phase: Math.random()*Math.PI*2 });
    return g;
  }

  _makePlanet({ radius=8, position=[0,0,0], colorA, colorB, colorC, atmoColor,
                lightDir=[1,0.5,1], ring=false, moonCount=0, satelliteCount=0, spin=0.04,
                bob=true, orbit=null }){
    const group = new THREE.Group();

    const geo = new THREE.SphereGeometry(radius, 72, 72);
    const mat = new THREE.ShaderMaterial({
      vertexShader: planetVertex,
      fragmentShader: planetFragment,
      uniforms:{
        uTime:{value:0},
        uColorA:{value:new THREE.Color(colorA)},
        uColorB:{value:new THREE.Color(colorB)},
        uColorC:{value:new THREE.Color(colorC)},
        uLightDir:{value:new THREE.Vector3(...lightDir)}
      }
    });
    const planet = new THREE.Mesh(geo, mat);
    group.add(planet);

    const atmoGeo = new THREE.SphereGeometry(radius*1.045, 72, 72);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      uniforms:{ uColor:{value:new THREE.Color(atmoColor || colorB)} },
      transparent:true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite:false
    });
    group.add(new THREE.Mesh(atmoGeo, atmoMat));

    if(ring){
      const ringGeo = new THREE.RingGeometry(radius*1.45, radius*2.0, 128);
      const ringMat = new THREE.MeshBasicMaterial({
        color:0x8fa6e0, transparent:true, opacity:0.18, side:THREE.DoubleSide
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI/2.3;
      group.add(ringMesh);
    }

    const moons = [];
    const moonColors = [0xcccccc, 0xe8c468, 0x9fc0ff];
    for(let i=0;i<moonCount;i++){
      const mGeo = new THREE.SphereGeometry(radius*0.09 + i*radius*0.03, 28, 28);
      const mMat = new THREE.MeshStandardMaterial({color:moonColors[i % moonColors.length], roughness:0.8, metalness:0.1, emissive:0x111111});
      const moon = new THREE.Mesh(mGeo, mMat);
      const mr = radius*1.7 + i*radius*0.65;
      moon.userData = { radius: mr, speed: 0.15 - i*0.04, angle: Math.random()*Math.PI*2, tilt: 0.3 + i*0.2 };
      group.add(moon);
      moons.push(moon);
    }

    for(let i=0;i<satelliteCount;i++){
      const sat = this._makeSatelliteMesh();
      const mr = radius*2.1 + i*radius*0.6;
      sat.userData = { radius: mr, speed: 0.22 + i*0.05, angle: Math.random()*Math.PI*2, tilt: 0.12 + i*0.08, isSat:true };
      group.add(sat);
      moons.push(sat);
    }

    group.position.set(...position);
    this.scene.add(group);

    this.planetMats.push(mat);
    this.spinPlanets.push({
      group, speed: spin, moons,
      basePos: new THREE.Vector3(...position),
      bob, orbit,
      bobPhase: Math.random()*Math.PI*2
    });

    return { group, mat };
  }

  _buildHeroPlanet(){
    const { group, mat } = this._makePlanet({
      radius:14, position:[0,0,-10],
      colorA:0x16306b, colorB:0x5b8cff, colorC:0xe8c468,
      lightDir:[1,0.5,1], ring:true, moonCount:2, satelliteCount:1, spin:0.05
    });
    this.heroPlanet = group;
    this.planetMat = mat;
    this.moons = this.spinPlanets[this.spinPlanets.length-1].moons;
  }

  _buildAboutPlanet(){
    const { group } = this._makePlanet({
      radius:6, position:[34,10,-65],
      colorA:0x123b2e, colorB:0x4fd1a0, colorC:0xe8c468,
      lightDir:[-1,0.5,1], moonCount:1, satelliteCount:1, spin:0.07
    });
    this.aboutPlanet = group;
  }

  _buildSkillsPlanet(){
    const { group, mat } = this._makePlanet({
      radius:10, position:[0,-260,-40],
      colorA:0x2a1450, colorB:0xa06bff, colorC:0x5b8cff,
      lightDir:[-1,0.4,1], satelliteCount:2, spin:0.04
    });
    this.skillsPlanet = group;
    this.skillsPlanetMat = mat;
  }

  _buildProjectPlanets(){
    const palette = [
      {colorA:0x3a1414, colorB:0xff7a5b, colorC:0xe8c468},
      {colorA:0x152a3a, colorB:0x5bc8ff, colorC:0xffffff},
      {colorA:0x2a1a08, colorB:0xe8c468, colorC:0xffffff},
      {colorA:0x1a1440, colorB:0xa06bff, colorC:0x5b8cff},
    ];
    const center = [0, -260, -190];
    const count = palette.length;
    const orbitR = 46;

    this.projectPlanets = [];
    for(let i=0;i<count;i++){
      const angle = (i / count) * Math.PI * 2;
      const pos = [
        center[0] + Math.cos(angle)*orbitR,
        center[1] + Math.sin(angle*0.6)*10,
        center[2] + Math.sin(angle)*orbitR
      ];
      const { group } = this._makePlanet({
        radius:5.5, position:pos,
        colorA:palette[i].colorA, colorB:palette[i].colorB, colorC:palette[i].colorC,
        lightDir:[1,0.4,-1], satelliteCount: i%2===0 ? 1 : 0, spin:0.06 + i*0.01,
        bob:false,
        orbit:{ center, radius:orbitR, speed:0.05 + i*0.015, angle, vTilt:10 }
      });
      this.projectPlanets.push(group);
    }
  }

  _buildTimelinePlanet(){
    const { group } = this._makePlanet({
      radius:9, position:[60,-200,-300],
      colorA:0x402a08, colorB:0xe8c468, colorC:0xff9a5b,
      lightDir:[1,0.3,1], ring:true, satelliteCount:1, spin:0.035
    });
    this.timelinePlanet = group;
  }

  _buildAchievementsPlanet(){
    const { group } = this._makePlanet({
      radius:7, position:[80,-100,-460],
      colorA:0x0a2a2a, colorB:0x4fd1c7, colorC:0xffffff,
      lightDir:[1,0.2,1], moonCount:1, satelliteCount:1, spin:0.06
    });
    this.achievementsPlanet = group;
  }

  _buildMeteors(){
    const count = this.isMobile ? 6 : 22;
    this.meteors = [];
    const group = new THREE.Group();
    for(let i=0;i<count;i++){
      const len = 3 + Math.random()*4;
      const geo = new THREE.CylinderGeometry(0.02,0.12,len,6,1);
      const mat = new THREE.MeshBasicMaterial({color:0xffe9c4, transparent:true, opacity:0.85});
      const m = new THREE.Mesh(geo, mat);
      m.userData = {
        speed: 30 + Math.random()*50,
        reset: () => {
          m.position.set(
            (Math.random()-0.5)*220,
            60 + Math.random()*40,
            (Math.random()-0.5)*220 - 60
          );
        }
      };
      m.rotation.z = Math.PI/3.4;
      m.userData.reset();
      group.add(m);
      this.meteors.push(m);
    }
    this.scene.add(group);
    this.meteorGroup = group;
  }

  _buildDust(){
    const count = this.isMobile ? 400 : 1400;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count*3);
    for(let i=0;i<count;i++){
      positions[i*3] = (Math.random()-0.5)*260;
      positions[i*3+1] = (Math.random()-0.5)*260;
      positions[i*3+2] = (Math.random()-0.5)*260;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
    const mat = new THREE.PointsMaterial({
      color:0x8fa6e0, size:0.5, transparent:true, opacity:0.5,
      depthWrite:false, blending:THREE.AdditiveBlending
    });
    this.dust = new THREE.Points(geo, mat);
    this.scene.add(this.dust);
  }

  _buildBlackhole(){
    const group = new THREE.Group();
    const diskGeo = new THREE.RingGeometry(6, 18, 128, 1);
    const diskMat = new THREE.MeshBasicMaterial({
      color:0xe8c468, side:THREE.DoubleSide, transparent:true, opacity:0.5
    });
    const disk = new THREE.Mesh(diskGeo, diskMat);
    disk.rotation.x = Math.PI/2.4;
    const coreGeo = new THREE.SphereGeometry(5,48,48);
    const coreMat = new THREE.MeshBasicMaterial({color:0x000000});
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(disk, core);
    group.position.set(120, 40, -650);
    this.blackhole = group;
    this.scene.add(group);
  }

  _makeExhaustSprite(){
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0, 'rgba(255,230,180,0.9)');
    grad.addColorStop(0.5, 'rgba(255,150,90,0.45)');
    grad.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,64,64);
    const tex = new THREE.CanvasTexture(c);
    return new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending});
  }

  _buildRockets(){
    const count = 5;
    const bodyMat = new THREE.MeshStandardMaterial({color:0xe9edf5, roughness:0.35, metalness:0.5});
    const noseMat = new THREE.MeshStandardMaterial({color:0xe8c468, roughness:0.3, metalness:0.4, emissive:0x331e00, emissiveIntensity:0.4});
    const finMat = new THREE.MeshStandardMaterial({color:0x5b8cff, roughness:0.5, metalness:0.3});

    for(let i=0;i<count;i++){
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,4.2,16), bodyMat);
      body.rotation.x = Math.PI/2;
      g.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55,1.6,16), noseMat);
      nose.rotation.x = Math.PI/2;
      nose.position.z = 2.9;
      g.add(nose);
      for(let f=0; f<3; f++){
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.5,1.3,3), finMat);
        fin.rotation.z = Math.PI/2;
        const ang = (f/3)*Math.PI*2;
        fin.position.set(Math.cos(ang)*0.6, Math.sin(ang)*0.6, -1.9);
        g.add(fin);
      }
      const exhaust = new THREE.Sprite(this._makeExhaustSprite());
      exhaust.scale.set(2.2,2.2,1);
      exhaust.position.z = -2.6;
      g.add(exhaust);

      this.scene.add(g);
      g.userData = { life: 0 };
      this._respawnRocket(g);
      this.rockets.push(g);
    }
  }

  _respawnRocket(g){
    const startR = 260 + Math.random()*120;
    const theta = Math.random()*Math.PI*2;
    const phi = Math.acos(Math.random()*2-1);
    const start = new THREE.Vector3(
      Math.sin(phi)*Math.cos(theta)*startR,
      Math.sin(phi)*Math.sin(theta)*startR - 130,
      Math.cos(phi)*startR - 200
    );
    const target = new THREE.Vector3(
      (Math.random()-0.5)*120,
      -260*Math.random(),
      -200*Math.random()
    );
    const dir = target.clone().sub(start).normalize();
    g.position.copy(start);
    g.lookAt(target);
    g.userData.dir = dir;
    g.userData.speed = 26 + Math.random()*22;
    g.userData.life = 14 + Math.random()*10;
  }

  setScroll(p, sectionFractions){
    this.scrollProgress = p;
    if(sectionFractions) this.sectionFractions = sectionFractions;
  }

  update(){
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;
    
    // Reduce animation speed for users who prefer reduced motion
    const animSpeed = this.prefersReducedMotion ? 0.1 : 1;

    this.mouse.x += (this.targetMouse.x - this.mouse.x) * 0.04;
    this.mouse.y += (this.targetMouse.y - this.mouse.y) * 0.04;

    this.planetMats.forEach(mat => { mat.uniforms.uTime.value = t * animSpeed; });

    this.spinPlanets.forEach(({group, speed, moons, basePos, bob, orbit, bobPhase}) => {
      group.rotation.y += dt * speed * animSpeed;

      if(orbit){
        orbit.angle += dt * orbit.speed * animSpeed;
        group.position.set(
          orbit.center[0] + Math.cos(orbit.angle)*orbit.radius,
          orbit.center[1] + Math.sin(orbit.angle*0.6)*orbit.vTilt,
          orbit.center[2] + Math.sin(orbit.angle)*orbit.radius
        );
      } else if(bob){
        group.position.set(
          basePos.x + Math.sin(t*0.18*animSpeed + bobPhase)*2.2,
          basePos.y + Math.sin(t*0.24*animSpeed + bobPhase)*1.6,
          basePos.z + Math.cos(t*0.15*animSpeed + bobPhase)*2.2
        );
      }

      moons.forEach(m=>{
        m.userData.angle += dt * m.userData.speed * animSpeed;
        const r = m.userData.radius;
        m.position.set(
          Math.cos(m.userData.angle)*r,
          Math.sin(m.userData.angle*0.6)*r*m.userData.tilt*0.3,
          Math.sin(m.userData.angle)*r*0.5
        );
        m.rotation.y += dt*0.3*animSpeed;
      });
    });

    this.blinkLights.forEach(b=>{
      const k = 0.4 + Math.abs(Math.sin(t*4*animSpeed + b.phase))*0.6;
      b.mat.color.setRGB(k, 0.15*k, 0.15*k);
    });

    this.rockets.forEach(r=>{
      r.position.addScaledVector(r.userData.dir, r.userData.speed*dt*animSpeed);
      r.userData.life -= dt;
      if(r.userData.life <= 0){ this._respawnRocket(r); }
    });

    this.starsFar.rotation.y += dt*0.002*animSpeed;
    this.starsMid.rotation.y -= dt*0.0035*animSpeed;
    this.starsNear.rotation.y += dt*0.005*animSpeed;
    this.nebula.rotation.y += dt*0.001*animSpeed;
    this.dust.rotation.y += dt*0.0015*animSpeed;

    this.meteors.forEach(m=>{
      m.position.y -= dt*m.userData.speed*animSpeed;
      m.position.x -= dt*m.userData.speed*0.6*animSpeed;
      if(m.position.y < -80){ m.userData.reset(); }
    });

    if(this.blackhole){
      this.blackhole.children[0].rotation.z += dt*0.4*animSpeed;
    }

    this._updateCamera(t);

    this.renderer.render(this.scene, this.camera);
  }

  _updateCamera(t){
    const p = this.scrollProgress;
    const mx = this.mouse.x, my = this.mouse.y;
    const sf = this.sectionFractions || {hero:0, about:0.13, skills:0.26, projects:0.4, timeline:0.55, achievements:0.7, contact:0.85};

    const path = [
      {p:sf.hero,         pos:[0,2,60],         look:[0,0,-10]},
      {p:sf.about,        pos:[44,16,10],       look:[34,10,-65]},
      {p:sf.skills,       pos:[10,-180,30],     look:[0,-260,-40]},
      {p:sf.projects,     pos:[0,-256,-130],    look:[0,-260,-190]},
      {p:sf.timeline,     pos:[40,-220,-260],   look:[60,-200,-300]},
      {p:sf.achievements, pos:[70,-130,-410],   look:[80,-100,-460]},
      {p:sf.contact,      pos:[60,10,-560],     look:[120,40,-650]},
      {p:1.00,            pos:[90,30,-600],     look:[120,40,-650]},
    ];

    let a = path[0], b = path[path.length-1];
    for(let i=0;i<path.length-1;i++){
      if(p >= path[i].p && p <= path[i+1].p){ a = path[i]; b = path[i+1]; break; }
    }
    const span = (b.p - a.p) || 1;
    const lt = Math.min(1, Math.max(0, (p - a.p) / span));
    const ease = lt*lt*(3-2*lt);

    const pos = new THREE.Vector3().fromArray(a.pos).lerp(new THREE.Vector3().fromArray(b.pos), ease);
    const look = new THREE.Vector3().fromArray(a.look).lerp(new THREE.Vector3().fromArray(b.look), ease);

    pos.x += mx * 4;
    pos.y += -my * 3;

    this.camRig.pos.lerp(pos, 0.06);
    this.camRig.look.lerp(look, 0.08);

    this.camera.position.copy(this.camRig.pos);
    this.camera.lookAt(this.camRig.look);

    this.camera.position.y += Math.sin(t*0.3)*0.3;
  }
}


/* ============================================================
    MAIN INITIALIZATION — Engine startup & Device Setup
    
    Instantiates the THREE.js SpaceEngine and starts animation loop.
    Device detection for mobile/tablet optimization already occurs
    in SpaceEngine constructor (reduces particles & disables WebGL
    on mobile, respects prefers-reduced-motion for accessibility).
    ============================================================ */

window.__applyLang = applyLang;

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('webgl-bg');
const engine = new SpaceEngine(canvas);

function raf(){
  engine.update();
  requestAnimationFrame(raf);
}
raf();

/* ============================================================
   LOADER SEQUENCE
   ============================================================ */
const loaderBar = document.getElementById('loaderBar');
const loaderPct = document.getElementById('loaderPct');
const loaderStatus = document.getElementById('loaderStatus');
const loader = document.getElementById('loader');

const statuses = [
  'Calibrating sensors',
  'Charting stellar coordinates',
  'Synchronizing orbital mechanics',
  'Rendering distant galaxies',
  'Stabilizing warp field',
  'Link established'
];

let progress = 0;
let statusIdx = 0;
const loadInterval = setInterval(() => {
  progress += Math.random()*14 + 6;
  if(progress >= 100){
    progress = 100;
    clearInterval(loadInterval);
    finishLoading();
  }
  loaderBar.style.width = progress + '%';
  loaderPct.textContent = Math.floor(progress) + '%';
  const idx = Math.min(statuses.length-1, Math.floor((progress/100)*statuses.length));
  if(idx !== statusIdx){
    statusIdx = idx;
    loaderStatus.textContent = statuses[idx];
  }
}, 220);

function finishLoading(){
  loaderStatus.textContent = statuses[statuses.length-1];
  setTimeout(()=>{
    loader.classList.add('hide');
    playIntro();
  }, 500);
}

/* ============================================================
   INTRO REVEAL (after loader)
   ============================================================ */
function playIntro(){
  const tl = gsap.timeline();
  tl.to('.hero-eyebrow', {opacity:1, duration:0.8, ease:'power2.out'})
    .to('.hero-name', {opacity:1, y:0, duration:1.2, ease:'power3.out'}, '+=0.1')
    .to('.hero-roles', {opacity:1, duration:0.8}, '-=0.4')
    .to('.scroll-cue', {opacity:1, duration:0.8}, '-=0.2');

  gsap.fromTo(canvas, {opacity:0}, {opacity:1, duration:1.5, ease:'power2.out'});
}
gsap.set('.hero-name', {y:30});

/* ============================================================
   ROLE TEXT CYCLER
   ============================================================ */
const roleKeys = ['role1','role2','role3','role4'];
const roleEl = document.querySelector('.hero-roles');
let roleIdx = 0;
function cycleRole(){
  const current = roleEl.querySelector('.role');
  gsap.to(current, {opacity:0, y:-10, duration:0.4, ease:'power2.in', onComplete:()=>{
    roleIdx = (roleIdx+1) % roleKeys.length;
    const txt = i18n[currentLang]?.[roleKeys[roleIdx]] || i18n.en[roleKeys[roleIdx]];
    current.innerHTML = `<span class="bracket">&lt;</span> ${txt} <span class="bracket">/&gt;</span>`;
    gsap.fromTo(current, {opacity:0, y:10}, {opacity:1, y:0, duration:0.5, ease:'power2.out'});
  }});
}
setInterval(cycleRole, 3200);

/* ============================================================
   CUSTOM CURSOR
   ============================================================ */
const cursor = document.getElementById('cursor');
window.addEventListener('mousemove', (e)=>{
  cursor.style.left = e.clientX + 'px';
  cursor.style.top = e.clientY + 'px';
});
document.querySelectorAll('a, button, .project-card, .skill-chip, input, textarea').forEach(el=>{
  el.addEventListener('mouseenter', ()=>cursor.classList.add('hover'));
  el.addEventListener('mouseleave', ()=>cursor.classList.remove('hover'));
});

/* ============================================================
   SCROLL PROGRESS -> ENGINE + HUD
   ============================================================ */
const sectionIds = ['hero','about','skills','projects','timeline','achievements','contact'];

let sectionFractions = {};
function computeSectionFractions(){
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  sectionFractions = {};
  sectionIds.forEach(id=>{
    const el = document.getElementById(id);
    sectionFractions[id] = docH > 0 ? el.offsetTop / docH : 0;
  });
}
computeSectionFractions();
window.addEventListener('resize', computeSectionFractions);
window.addEventListener('load', computeSectionFractions);

function updateScroll(){
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const p = docH > 0 ? window.scrollY / docH : 0;
  engine.setScroll(p, sectionFractions);

  document.getElementById('hudScroll').textContent = Math.round(p*100) + '%';
  document.getElementById('hudVel').textContent = (p*1.92).toFixed(2);
  document.getElementById('hudX').textContent = (Math.sin(p*6)*120).toFixed(1);
  document.getElementById('hudY').textContent = (-p*260).toFixed(1);
  document.getElementById('hudZ').textContent = (-p*650).toFixed(1);

  const sectorIdx = Math.min(6, Math.floor(p*7));
  document.getElementById('hudSector').textContent = String(sectorIdx+1).padStart(2,'0');

  let activeId = sectionIds[0];
  sectionIds.forEach(id=>{
    const el = document.getElementById(id);
    const rect = el.getBoundingClientRect();
    if(rect.top < window.innerHeight*0.5 && rect.bottom > window.innerHeight*0.5){
      activeId = id;
    }
  });
  document.querySelectorAll('.navdots button').forEach(btn=>{
    btn.classList.toggle('active', btn.dataset.target === activeId);
  });
}
window.addEventListener('scroll', updateScroll, {passive:true});
updateScroll();

document.querySelectorAll('.navdots button').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.getElementById(btn.dataset.target).scrollIntoView({behavior:'smooth'});
  });
});

/* ============================================================
   GSAP SCROLL REVEALS
   ============================================================ */
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function revealOnScroll(selector, opts={}){
  document.querySelectorAll(selector).forEach((el)=>{
   if(prefersReducedMotion){
     gsap.to(el, {opacity:1, y:0, duration:0.1});
   } else {
     gsap.fromTo(el, {opacity:0, y:40}, {
       opacity:1, y:0, duration:1, ease:'power3.out',
       scrollTrigger:{trigger:el, start:'top 85%'},
       ...opts
     });
   }
  });
}
revealOnScroll('.section-head');
revealOnScroll('.data-panel');
revealOnScroll('.bio-panel');
revealOnScroll('.project-card');
revealOnScroll('.timeline-item');
revealOnScroll('.contact-form');
revealOnScroll('.channel-link');
revealOnScroll('.achievement-card');

/* ============================================================
   SKILLS RENDERING — Dynamic Orbit Layout
    
   Renders skills as orbiting chips around a central point.
   Updates on window resize to maintain responsive layout.
   Animated with smooth sine-wave bobbing effect.
   ============================================================ */
const skills = ['Python','JavaScript','HTML','CSS','React','python-telegram-bot','Telegram API','Three.js','WebGL','Game Dev','Linux','Git'];
const stage = document.getElementById('skillsStage');

function layoutSkills(){
  stage.innerHTML = '';
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const cx = w/2, cy = h/2;
  const baseR = Math.min(w,h) * 0.42;
  skills.forEach((skill, i)=>{
    const angle = (i / skills.length) * Math.PI * 2;
    const r = baseR * (0.78 + (i%3)*0.11);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r * 0.62;
    const chip = document.createElement('div');
    chip.className = 'skill-chip';
    chip.textContent = skill;
    chip.style.left = x + 'px';
    chip.style.top = y + 'px';
    chip.style.transform = 'translate(-50%,-50%)';
    chip.dataset.baseX = x;
    chip.dataset.baseY = y;
    chip.dataset.angle = angle;
    chip.dataset.r = r;
    stage.appendChild(chip);
  });
}
layoutSkills();
window.addEventListener('resize', layoutSkills);

let skillTime = 0;
function animateSkills(){
  skillTime += prefersReducedMotion ? 0.001 : 0.006;
  document.querySelectorAll('.skill-chip').forEach((chip, i)=>{
    const baseX = parseFloat(chip.dataset.baseX);
    const baseY = parseFloat(chip.dataset.baseY);
    const offset = Math.sin(skillTime + i) * (prefersReducedMotion ? 1 : 8);
    chip.style.top = (baseY + offset) + 'px';
  });
  requestAnimationFrame(animateSkills);
}
animateSkills();

/* ============================================================
   PROJECTS & ACHIEVEMENTS — Portfolio Showcase
    
   Displays professional projects with descriptions, tags, and
   visual branding. Achievements highlight notable accomplishments
   with emoji icons and descriptions in multiple languages.
   All content is dynamically generated from data objects.
   ============================================================ */
const projects = [
  {
    title:'Sayohat (Travel Bot)',
    desc:'Telegram bot in Uzbek covering 100 countries, with paginated browsing, search, and direct Google Maps links for each country.',
    tags:['Python','python-telegram-bot','Telegram API'],
    color:'linear-gradient(135deg, #5b8cff, #a06bff)'
  },
  {
    title:'3D Tank Battle',
    desc:'Two-player 3D tank battle game in the browser — isometric rendering, terrain deformation, and multiple weapon types, built with plain HTML/CSS/JavaScript.',
    tags:['JavaScript','HTML5 Canvas','Game Dev'],
    color:'linear-gradient(135deg, #e8c468, #5b8cff)'
  },
  {
    title:'Luxury Store Button',
    desc:'A React UI component for a fashion store — dark background, gold accents, Montserrat/Cormorant Garamond typography, fully interactive.',
    tags:['React','UI Design']
    ,color:'linear-gradient(135deg, #a06bff, #e8c468)'
  },
  {
    title:'Koinot AI Portfolio',
    desc:'This cinematic, WebGL-driven galaxy portfolio — procedural shader planets, scroll-driven camera, and a full deep-space HUD.',
    tags:['Three.js','WebGL','GSAP'],
    color:'linear-gradient(135deg, #5b8cff, #2a3a7a)'
  }
];

const grid = document.getElementById('projectsGrid');
projects.forEach((proj, i)=>{
  const card = document.createElement('div');
  card.className = 'project-card glass';
  card.innerHTML = `
    <div class="project-orb" style="background:${proj.color}"></div>
    <div class="pnum">0${i+1}</div>
    <h3>${proj.title}</h3>
    <p>${proj.desc}</p>
    <div class="project-tags">${proj.tags.map(t=>`<span>${t}</span>`).join('')}</div>
  `;
  grid.appendChild(card);
});

/* ============================================================
   TIMELINE
   ============================================================ */
const timelineData = [
  {year:'—', key:'tlItem1'},
  {year:'—', key:'tlItem2'},
  {year:'—', key:'tlItem3'},
  {year:'2026', key:'tlItem4'}
];
const track = document.getElementById('timelineTrack');
function renderTimeline(lang){
  const l = lang || 'en';
  const t = i18n[l] || i18n.en;
  track.innerHTML = '';
  timelineData.forEach(item=>{
    const el = document.createElement('div');
    el.className = 'timeline-item';
    el.innerHTML = `
      <div class="t-year">${item.year}</div>
      <h3>${t[item.key + 'Title'] || ''}</h3>
      <p>${t[item.key + 'Desc'] || ''}</p>
    `;
    track.appendChild(el);
  });
}

/* ============================================================
   ACHIEVEMENTS
   ============================================================ */
const achievementsData = [
  {icon:'🏆', title:'Best Telegram Bot', titleUZ:'Eng yaxshi Telegram bot', titleRU:'Лучший Telegram бот', desc:'Developed Sayohat — a bot covering 100+ countries, recognized for UX and localization.', descUZ:'100 dan ortiq davlatni qamrab olgan bot, UX va lokalizatsiya uchun tan olingan.', descRU:'Разработал Sayohat — бот, охватывающий 100+ стран, отмеченный за UX и локализацию.'},
  {icon:'🚀', title:'3D Web Pioneer', titleUZ:'3D veb kashfiyotchisi', titleRU:'3D веб-первопроходец', desc:'Built a full WebGL space scene with procedural shaders, scroll-driven camera, and orbital mechanics.', descUZ:'Protsessual shaderlar, scroll kamerasi va orbital mexanikaga ega to\'liq WebGL kosmik sahna yaratildi.', descRU:'Создал полноценную WebGL космическую сцену с процедурными шейдерами, камерой и орбитальной механикой.'},
  {icon:'🎮', title:'Game Dev Challenge', titleUZ:'O\'yin yaratish challenge', titleRU:'Game Dev Challenge', desc:'Two-player 3D tank battle with terrain deformation, built in pure JS — no engines.', descUZ:'Sof JS da yaratilgan 3D tank jangi — terrain deformatsiyasi bilan, dvigatelsiz.', descRU:'Танковое 3D сражение для двух игроков с деформацией ландшафта на чистом JS.'},
  {icon:'🌐', title:'Open Source Contributor', titleUZ:'Ochiq manba hissadori', titleRU:'Участник open source', desc:'Actively contributing to web tooling and bot libraries, sharing knowledge with the dev community.', descUZ:'Veb vositalar va bot kutubxonalariga faol hissa qo\'shadi, bilimlarni dasturchilar bilan bo\'lishadi.', descRU:'Активно участвует в разработке веб-инструментов и библиотек для ботов, делится знаниями.'},
];

const gridAchievements = document.getElementById('achievementsGrid');
function renderAchievements(lang){
  const l = lang || 'en';
  gridAchievements.innerHTML = '';
  achievementsData.forEach((a, i)=>{
    const card = document.createElement('div');
    card.className = 'achievement-card glass';
    card.innerHTML = `
      <div class="a-icon">${a.icon}</div>
      <div class="a-body">
        <h3>${a['title' + (l === 'uz' ? 'UZ' : l === 'ru' ? 'RU' : '')] || a.title}</h3>
        <p>${a['desc' + (l === 'uz' ? 'UZ' : l === 'ru' ? 'RU' : '')] || a.desc}</p>
      </div>
    `;
    gridAchievements.appendChild(card);
  });
}

/* ============================================================
   CONTACT FORM — Formspree Integration
    
   Handles form submission with immediate user feedback.
   Form automatically submits to Formspree (mwpzvkyl) without
   requiring backend infrastructure. Backend email delivery
   handled by Formspree service.
   ============================================================ */
document.getElementById('contactForm').addEventListener('submit', (e)=>{
  const btn = e.target.querySelector('.send-btn');
  const original = btn.textContent;
  btn.textContent = i18n[currentLang].formSent || 'Transmitted ✓';
  btn.style.filter = 'brightness(1.3)';
  btn.disabled = true;
  // Form will submit to Formspree automatically
  setTimeout(()=>{
   btn.textContent = original;
   btn.style.filter = '';
   btn.disabled = false;
  }, 3000);
});

/* ============================================================
   REFRESH SCROLLTRIGGER AFTER DYNAMIC CONTENT
   ============================================================ */
window.addEventListener('load', ()=>{
  ScrollTrigger.refresh();
});

/* ============================================================
   LANGUAGE SYSTEM — EN / UZ / RU
   ============================================================ */
const i18n = {
  en: {
    heroEyebrow: 'KOINOT AI · TRANSMISSION INCOMING',
    heroName: 'Hello, I am',
    heroNameAccent: 'Davron',
    scrollCue: 'Descend',
    role1: 'Frontend Developer',
    role2: 'Telegram Bot Developer',
    role3: 'Game Developer',
    role4: 'Koinot AI Architect',
    aiSubtitle: 'Assistant about Davron',
    aboutEyebrow: '01 / TRANSMISSION LOG',
    aboutTitle: 'About the Architect',
    nameLabel: 'Name', nameVal: 'Davron',
    ageLabel: 'Age', ageVal: '—',
    locLabel: 'Location', locVal: 'Uzbekistan',
    expLabel: 'Experience', expVal: '— years',
    focusLabel: 'Focus', focusVal: 'Frontend, Bots & Game Dev',
    statusLabel: 'Status', statusVal: 'Available for missions',
    bioQuote: '// KOINOT AI BIOGRAPHY.LOG',
    bioP1: 'I build interfaces and tools that feel like they belong in worlds bigger than the screen — from Telegram bots that help people navigate, to browser games with real physics, to interfaces with a cinematic edge.',
    bioP2: 'Lately I have been deep in 3D web experiences, Python-based Telegram bots, and polished React UI components — calling this corner of my work Koinot AI.',
    skillsEyebrow: '02 / SYSTEMS ONLINE',
    skillsTitle: 'Skills in Orbit',
    projectsEyebrow: '03 / CHARTED WORLDS',
    projectsTitle: 'Projects Galaxy',
    timelineEyebrow: '04 / FLIGHT RECORDER',
    timelineTitle: 'Experience Timeline',
    achievementsEyebrow: '05 / MILESTONES',
    achievementsTitle: 'Achievements',
    contactEyebrow: '06 / OPEN CHANNEL',
    contactTitle: 'Contact Station',
    formName: 'Your name',
    formEmail: 'Your email',
    formMsg: 'Message',
    formPlaceholderName: 'Jane Doe',
    formPlaceholderEmail: 'jane@domain.com',
    formPlaceholderMsg: 'Tell me about your mission...',
    formBtn: 'Transmit Message',
    formSent: 'Transmitted ✓',
    ghLabel: 'GITHUB',
    liLabel: 'LINKEDIN',
    tgLabel: 'TELEGRAM',
    emailLabel: 'EMAIL',
    footer: '© 2026 DAVRON — KOINOT AI — TRANSMITTED FROM DEEP SPACE',
    aiPlaceholder: 'Type your question...',
    aiSend: 'SEND',
    aiGreeting: 'Hello! I am Koinot AI. What would you like to know about Davron?',
    aiAnswerDefault: 'I don\'t have information about that yet, but you can ask about skills, projects, experience, or contact.',
    aiAnswerHello: 'Hello! I am Koinot AI — Davron\'s assistant. You can ask about his skills, projects, or how to contact him.',
    aiAnswerBio: 'Davron is a frontend developer, Telegram bot and browser game creator from Uzbekistan. His focus: React interfaces, Python Telegram bots, and Three.js/WebGL 3D experiences.',
    aiAnswerSkills: 'Skills: ',
    aiAnswerProjects: 'Projects:\n',
    aiAnswerContact: 'Contact: GitHub — github.com/davronumrzoqov, LinkedIn — linkedin.com/in/davronbek-umrzoqov-b1a842394/, Email — davronbekumrzoqov6@gmail.com. You can also use the Contact Station form.',
    aiAnswerTimeline: 'Timeline:\n',
    aiAnswerPlanets: 'The page has 7 sectors with planets: Hero, About, Skills, Projects, Timeline, Achievements, Contact. Rockets fly between them — scroll to explore!',
    tlItem1Title: 'Frontend & UI development',
    tlItem1Desc: 'Building interactive components and pages with React and modern CSS, with an eye for distinctive visual design.',
    tlItem2Title: 'Telegram bot development',
    tlItem2Desc: 'Designing and shipping Telegram bots in Python — from data browsing to search and location features.',
    tlItem3Title: 'Browser game development',
    tlItem3Desc: 'Creating real-time, canvas/WebGL-based games — physics, rendering, and multiplayer-style interactions.',
    tlItem4Title: 'Koinot AI',
    tlItem4Desc: 'Building ambitious, cinematic web experiences like this one — full WebGL galaxies and scroll-driven cameras.',
    hudStatus: 'STATUS',
    hudVelocity: 'VELOCITY',
    hudCoord: 'COORD',
    hudScroll: 'SCROLL PROGRESS',
    hudSystem: 'SYSTEM',
    hudBuild: 'BUILD',
    hudStatusVal: 'NOMINAL',
  },
  uz: {
    heroEyebrow: 'KOINOT AI · UZATISH KELDI',
    heroName: 'Salom, men',
    heroNameAccent: 'Davron',
    scrollCue: 'Pastga tush',
    role1: 'Frontend Dasturchi',
    role2: 'Telegram Bot Dasturchi',
    role3: 'O\'yin Dasturchisi',
    role4: 'Koinot AI Arxitektori',
    aiSubtitle: 'Davron haqida yordamchi',
    aboutEyebrow: '01 / UZATISH JURNALI',
    aboutTitle: 'Arxitektor haqida',
    nameLabel: 'Ism', nameVal: 'Davron',
    ageLabel: 'Yosh', ageVal: '—',
    locLabel: 'Joylashuv', locVal: 'O\'zbekiston',
    expLabel: 'Tajriba', expVal: '— yil',
    focusLabel: 'Yo\'nalish', focusVal: 'Frontend, Botlar va O\'yinlar',
    statusLabel: 'Holat', statusVal: 'Missiyalar uchun ochiq',
    bioQuote: '// KOINOT AI TARJIMAI HOL',
    bioP1: 'Interfeyslar va vositalar yarataman — Telegram botlardan tortib, real fizikali brauzer o\'yinlarigacha.',
    bioP2: 'Hozirda 3D veb tajribalar, Python Telegram botlar va React UI komponentlar ustida ishlayapman.',
    skillsEyebrow: '02 / TIZIMLAR FAOLLASHTIRILDI',
    skillsTitle: 'Mahoratlar',
    projectsEyebrow: '03 / KASHF ETILGAN DUNYOLAR',
    projectsTitle: 'Loyihalar',
    timelineEyebrow: '04 / PARVOZ YOZUVCHISI',
    timelineTitle: 'Tajriba',
    achievementsEyebrow: '05 / YUTUQLAR',
    achievementsTitle: 'Yutuqlar',
    contactEyebrow: '06 / ALOQA KANALI',
    contactTitle: 'Bog\'lanish',
    formName: 'Ismingiz',
    formEmail: 'Emailingiz',
    formMsg: 'Xabar',
    formPlaceholderName: 'Jane Doe',
    formPlaceholderEmail: 'jane@domain.com',
    formPlaceholderMsg: 'Missiyangiz haqida yozing...',
    formBtn: 'Xabarni yuborish',
    formSent: 'Yuborildi ✓',
    ghLabel: 'GITHUB',
    liLabel: 'LINKEDIN',
    tgLabel: 'TELEGRAM',
    emailLabel: 'EMAIL',
    footer: '© 2026 DAVRON — KOINOT AI — KOSMOSDAN UZATILDI',
    aiPlaceholder: 'Savolingizni yozing...',
    aiSend: 'YUBOR',
    aiGreeting: 'Salom! Men Koinot AI. Davron haqida nimani bilmoqchisiz?',
    aiAnswerDefault: 'Bu haqida hozircha aniq ma\'lumotim yo\'q, lekin ko\'nikmalar, loyihalar, tajriba yoki bog\'lanish haqida so\'rasangiz yordam bera olaman.',
    aiAnswerHello: 'Salom! Men Koinot AI — Davronning yordamchisiman. Uning ko\'nikmalari, loyihalari yoki bog\'lanish haqida so\'rashingiz mumkin.',
    aiAnswerBio: 'Davron — frontend developer, Telegram bot va brauzer o\'yinlar yaratuvchisi, O\'zbekistonda yashaydi.',
    aiAnswerSkills: 'Ko\'nikmalari: ',
    aiAnswerProjects: 'Loyihalar:\n',
    aiAnswerContact: 'Bog\'lanish: GitHub — github.com/davronumrzoqov, LinkedIn — linkedin.com/in/davronbek-umrzoqov-b1a842394/, Email — davronbekumrzoqov6@gmail.com. Yoki Contact Station formasini to\'ldiring.',
    aiAnswerTimeline: 'Tajriba:\n',
    aiAnswerPlanets: 'Sahifa 7 ta sektordan iborat: Hero, About, Skills, Projects, Timeline, Achievements, Contact. Ular orasida raketalar uchadi — scroll qilib sayohat qiling!',
    tlItem1Title: 'Frontend va UI',
    tlItem1Desc: 'React va zamonaviy CSS bilan interaktiv komponentlar yaratish.',
    tlItem2Title: 'Telegram botlar',
    tlItem2Desc: 'Python bilan Telegram botlar yaratish — ma\'lumotlarni qidirish va joylashuv xususiyatlari.',
    tlItem3Title: 'Brauzer o\'yinlari',
    tlItem3Desc: 'Canvas/WebGL asosida real-time o\'yinlar yaratish — fizika, rendering, interaktivlik.',
    tlItem4Title: 'Koinot AI',
    tlItem4Desc: 'WebGL galaktikalar va scroll kamerasi bilan kinematik veb tajribalar yaratish.',
    hudStatus: 'HOLAT',
    hudVelocity: 'TEZLIK',
    hudCoord: 'KOORD',
    hudScroll: 'SILJISH',
    hudSystem: 'TIZIM',
    hudBuild: 'QURILMA',
    hudStatusVal: 'NOMINAL',
  },
  ru: {
    heroEyebrow: 'KOINOT AI · ПЕРЕДАЧА ВХОДИТ',
    heroName: 'Привет, я',
    heroNameAccent: 'Даврон',
    scrollCue: 'Вниз',
    role1: 'Frontend Разработчик',
    role2: 'Разработчик Telegram ботов',
    role3: 'Разработчик Игр',
    role4: 'Архитектор Koinot AI',
    aiSubtitle: 'Ассистент о Давроне',
    aboutEyebrow: '01 / ЖУРНАЛ ПЕРЕДАЧ',
    aboutTitle: 'Об Архитекторе',
    nameLabel: 'Имя', nameVal: 'Даврон',
    ageLabel: 'Возраст', ageVal: '—',
    locLabel: 'Местоположение', locVal: 'Узбекистан',
    expLabel: 'Опыт', expVal: '— лет',
    focusLabel: 'Фокус', focusVal: 'Frontend, Боты и Игры',
    statusLabel: 'Статус', statusVal: 'Открыт для миссий',
    bioQuote: '// KOINOT AI БИОГРАФИЯ',
    bioP1: 'Я создаю интерфейсы и инструменты, которые кажутся частью миров за пределами экрана — от Telegram ботов до браузерных игр с физикой.',
    bioP2: 'Сейчас работаю с 3D веб-технологиями, Python Telegram ботами и React UI компонентами.',
    skillsEyebrow: '02 / СИСТЕМЫ АКТИВИРОВАНЫ',
    skillsTitle: 'Навыки',
    projectsEyebrow: '03 / ОТКРЫТЫЕ МИРЫ',
    projectsTitle: 'Проекты',
    timelineEyebrow: '04 / БОРТОВОЙ САМОПИСЕЦ',
    timelineTitle: 'Опыт',
    achievementsEyebrow: '05 / ДОСТИЖЕНИЯ',
    achievementsTitle: 'Достижения',
    contactEyebrow: '06 / КАНАЛ СВЯЗИ',
    contactTitle: 'Контакты',
    formName: 'Ваше имя',
    formEmail: 'Ваш email',
    formMsg: 'Сообщение',
    formPlaceholderName: 'Jane Doe',
    formPlaceholderEmail: 'jane@domain.com',
    formPlaceholderMsg: 'Расскажите о своей миссии...',
    formBtn: 'Отправить',
    formSent: 'Отправлено ✓',
    ghLabel: 'GITHUB',
    liLabel: 'LINKEDIN',
    tgLabel: 'TELEGRAM',
    emailLabel: 'EMAIL',
    footer: '© 2026 DAVRON — KOINOT AI — ПЕРЕДАНО ИЗ КОСМОСА',
    aiPlaceholder: 'Напишите вопрос...',
    aiSend: 'ОТПР',
    aiGreeting: 'Здравствуйте! Я Koinot AI. Что вы хотите узнать о Давроне?',
    aiAnswerDefault: 'У меня пока нет информации об этом, но вы можете спросить о навыках, проектах, опыте или контактах.',
    aiAnswerHello: 'Здравствуйте! Я Koinot AI — помощник Даврона. Спрашивайте о его навыках, проектах или контактах.',
    aiAnswerBio: 'Даврон — frontend разработчик, создатель Telegram ботов и браузерных игр из Узбекистана.',
    aiAnswerSkills: 'Навыки: ',
    aiAnswerProjects: 'Проекты:\n',
    aiAnswerContact: 'Контакты: GitHub — github.com/davronumrzoqov, LinkedIn — linkedin.com/in/davronbek-umrzoqov-b1a842394/, Email — davronbekumrzoqov6@gmail.com. Или заполните форму в разделе Contact Station.',
    aiAnswerTimeline: 'Опыт:\n',
    aiAnswerPlanets: 'Страница состоит из 7 секторов: Hero, About, Skills, Projects, Timeline, Achievements, Contact. Между ними летают ракеты — скролльте для путешествия!',
    tlItem1Title: 'Frontend и UI',
    tlItem1Desc: 'Создание интерактивных компонентов с React и современным CSS.',
    tlItem2Title: 'Telegram боты',
    tlItem2Desc: 'Разработка Telegram ботов на Python — поиск данных и функции местоположения.',
    tlItem3Title: 'Браузерные игры',
    tlItem3Desc: 'Создание real-time игр на Canvas/WebGL — физика, рендеринг, интерактивность.',
    tlItem4Title: 'Koinot AI',
    tlItem4Desc: 'Создание кинематографических веб-экспериментов с WebGL галактиками и скролл-камерой.',
    hudStatus: 'СТАТУС',
    hudVelocity: 'СКОРОСТЬ',
    hudCoord: 'КООРД',
    hudScroll: 'ПРОГРЕСС',
    hudSystem: 'СИСТЕМА',
    hudBuild: 'СБОРКА',
    hudStatusVal: 'НОРМАЛЬНО',
  }
};
renderTimeline('en');
renderAchievements('en');

let currentLang = 'en';

function applyLang(lang){
  try { currentLang = lang; } catch(e) { return; }
  let t;
  try { t = i18n[lang]; } catch(e) { return; }
  if(!t) return;

  document.querySelector('.hero-eyebrow').textContent = t.heroEyebrow;
  document.querySelector('.hero-name').innerHTML = `${t.heroName}<br><span class="accent">${t.heroNameAccent}</span>`;
  document.querySelector('.scroll-cue span').textContent = t.scrollCue;

  const roleMap = [t.role1, t.role2, t.role3, t.role4];
  const curRole = document.querySelector('.hero-roles .role');
  if(curRole) curRole.innerHTML = `<span class="bracket">&lt;</span> ${roleMap[roleIdx]} <span class="bracket">/&gt;</span>`;

  const aboutEyebrow = document.querySelector('#about .eyebrow');
  if(aboutEyebrow) aboutEyebrow.textContent = t.aboutEyebrow;
  const aboutTitle = document.querySelector('#about .section-head h2');
  if(aboutTitle) aboutTitle.textContent = t.aboutTitle;

  const dataRows = document.querySelectorAll('.data-row');
  if(dataRows.length >= 6){
    dataRows[0].querySelector('.k').textContent = t.nameLabel;
    dataRows[0].querySelector('.v').textContent = t.nameVal;
    dataRows[1].querySelector('.k').textContent = t.ageLabel;
    dataRows[1].querySelector('.v').textContent = t.ageVal;
    dataRows[2].querySelector('.k').textContent = t.locLabel;
    dataRows[2].querySelector('.v').textContent = t.locVal;
    dataRows[3].querySelector('.k').textContent = t.expLabel;
    dataRows[3].querySelector('.v').textContent = t.expVal;
    dataRows[4].querySelector('.k').textContent = t.focusLabel;
    dataRows[4].querySelector('.v').textContent = t.focusVal;
    dataRows[5].querySelector('.k').textContent = t.statusLabel;
    dataRows[5].querySelector('.v').textContent = t.statusVal;
  }
  const bioQuote = document.querySelector('.bio-panel .quote-mark');
  if(bioQuote) bioQuote.textContent = t.bioQuote;
  const bioPs = document.querySelectorAll('.bio-panel p');
  if(bioPs.length >= 2){
    bioPs[0].textContent = t.bioP1;
    bioPs[1].textContent = t.bioP2;
  }

  const skillsE = document.querySelector('#skills .eyebrow');
  if(skillsE) skillsE.textContent = t.skillsEyebrow;
  const skillsT = document.querySelector('#skills .section-head h2');
  if(skillsT) skillsT.textContent = t.skillsTitle;
  const projE = document.querySelector('#projects .eyebrow');
  if(projE) projE.textContent = t.projectsEyebrow;
  const projT = document.querySelector('#projects .section-head h2');
  if(projT) projT.textContent = t.projectsTitle;
  const timeE = document.querySelector('#timeline .eyebrow');
  if(timeE) timeE.textContent = t.timelineEyebrow;
  const timeT = document.querySelector('#timeline .section-head h2');
  if(timeT) timeT.textContent = t.timelineTitle;
  const achE = document.querySelector('#achievements .eyebrow');
  if(achE) achE.textContent = t.achievementsEyebrow;
  const achT = document.querySelector('#achievements .section-head h2');
  if(achT) achT.textContent = t.achievementsTitle;
  const conE = document.querySelector('#contact .eyebrow');
  if(conE) conE.textContent = t.contactEyebrow;
  const conT = document.querySelector('#contact .section-head h2');
  if(conT) conT.textContent = t.contactTitle;

  const form = document.getElementById('contactForm');
  if(form){
    const labels = form.querySelectorAll('.form-field label');
    const inputs = form.querySelectorAll('.form-field input, .form-field textarea');
    if(labels.length >= 3){
      labels[0].textContent = t.formName;
      labels[1].textContent = t.formEmail;
      labels[2].textContent = t.formMsg;
    }
    if(inputs.length >= 3){
      inputs[0].placeholder = t.formPlaceholderName;
      inputs[1].placeholder = t.formPlaceholderEmail;
      inputs[2].placeholder = t.formPlaceholderMsg;
    }
    const sendBtn = form.querySelector('.send-btn');
    if(sendBtn) sendBtn.textContent = t.formBtn;
  }

  const channels = document.querySelectorAll('.channel-link .c-name');
  if(channels.length >= 4){
    channels[0].textContent = t.ghLabel;
    channels[1].textContent = t.liLabel;
    channels[2].textContent = t.tgLabel;
    channels[3].textContent = t.emailLabel;
  }

  const footer = document.querySelector('footer');
  if(footer) footer.textContent = t.footer;

  const aiInput = document.getElementById('aiInput');
  if(aiInput) aiInput.placeholder = t.aiPlaceholder;
  const aiSend = document.getElementById('aiSend');
  if(aiSend) aiSend.textContent = t.aiSend;
  const aiSubtitle = document.getElementById('aiSubtitle');
  if(aiSubtitle) aiSubtitle.textContent = t.aiSubtitle;
  
  const hudLabels = document.querySelectorAll('.hud .label');
  if(hudLabels.length > 0){
    hudLabels[0].textContent = t.hudStatus + ':';
    if(hudLabels[1]) hudLabels[1].textContent = t.hudVelocity + ':';
    if(hudLabels[2]) hudLabels[2].textContent = t.hudCoord;
  }
  const hudScrollLabel = document.querySelectorAll('.hud-bl .label');
  if(hudScrollLabel.length > 0) hudScrollLabel[0].textContent = t.hudScroll;
  const hudSysLabels = document.querySelectorAll('.hud-br .label');
  if(hudSysLabels.length >= 2){
    hudSysLabels[0].textContent = t.hudSystem;
    hudSysLabels[1].textContent = t.hudBuild;
  }

  document.querySelector('.lang-btn.active')?.classList.remove('active');
  document.querySelector(`.lang-btn[data-lang="${lang}"]`)?.classList.add('active');

  renderAchievements(lang);
  renderTimeline(lang);

  updateSuggestions(lang);
}
window.__applyLang = applyLang;

let aiHandleSend = null;

function updateSuggestions(lang){
  const wrap = document.getElementById('aiSuggest');
  if(!wrap) return;
  wrap.innerHTML = '';
  const sMap = lang === 'uz'
    ? ["Ko'nikmalar?", "Loyihalar?", "Bog'lanish?", "Tajriba?"]
    : lang === 'ru'
    ? ["Навыки?", "Проекты?", "Контакты?", "Опыт?"]
    : ["Skills?", "Projects?", "Contact?", "Experience?"];
  sMap.forEach(s=>{
    const b = document.createElement('button');
    b.textContent = s;
    b.addEventListener('click', ()=>{
      if(aiHandleSend) aiHandleSend(s);
    });
    wrap.appendChild(b);
  });
}

// Initialize with English
applyLang('en');

/* ============================================================
   KOINOT AI — on-page assistant
   ============================================================ */
(function(){
  const toggle = document.getElementById('aiToggle');
  const panel = document.getElementById('aiPanel');
  const closeBtn = document.getElementById('aiClose');
  const body = document.getElementById('aiBody');
  const suggestWrap = document.getElementById('aiSuggest');
  const input = document.getElementById('aiInput');
  const sendBtn = document.getElementById('aiSend');

  function addMsg(text, who){
    const el = document.createElement('div');
    el.className = 'ai-msg ' + who;
    el.textContent = text;
    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
  }

  function t(key){ return i18n[currentLang][key] || i18n.en[key] || key; }

  function answer(qRaw){
    const q = qRaw.toLowerCase();
    if(/salom|hi|hello|assalomu|здравств|привет/.test(q)){
      return t('aiAnswerHello');
    }
    if(/kim|haqida|about|biograph|кто|биограф/.test(q)){
      return t('aiAnswerBio');
    }
    if(/skill|ko'nikma|tech|stack|texnolog|навык|технолог/.test(q)){
      return t('aiAnswerSkills') + skills.join(', ') + ".";
    }
    if(/loyiha|project|portfolio|ish|проект|работ/.test(q)){
      return t('aiAnswerProjects') + projects.map(p => `• ${p.title} — ${p.desc}`).join('\n');
    }
    if(/bog'lan|contact|email|telegram|github|linkedin|связ|контакт/.test(q)){
      return t('aiAnswerContact');
    }
    if(/tajriba|experience|timeline|yo'l|safar|опыт/.test(q)){
      return t('aiAnswerTimeline') + i18n[currentLang].tlItem1Title + ', ' + i18n[currentLang].tlItem2Title + ', ' + i18n[currentLang].tlItem3Title + ', ' + i18n[currentLang].tlItem4Title;
    }
    if(/sayyora|planet|raketa|rocket|sun'iy yo'ldosh|satellite|планет/.test(q)){
      return t('aiAnswerPlanets');
    }
    return t('aiAnswerDefault');
  }

  function handleSend(text){
    const val = (text !== undefined ? text : input.value).trim();
    if(!val) return;
    addMsg(val, 'user');
    input.value = '';
    setTimeout(()=> addMsg(answer(val), 'bot'), 350);
  }
  aiHandleSend = handleSend;
  updateSuggestions(currentLang);

  toggle.addEventListener('click', ()=>{
    panel.classList.toggle('open');
    if(panel.classList.contains('open') && !body.dataset.greeted){
      body.dataset.greeted = '1';
      addMsg(t('aiGreeting'), 'bot');
    }
  });
  closeBtn.addEventListener('click', ()=> panel.classList.remove('open'));
  sendBtn.addEventListener('click', ()=> handleSend());
  input.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') handleSend(); });
})();
