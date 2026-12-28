import * as THREE from 'three';
import type { GraphicsQuality, WeatherType, ZoneDef } from '../types';

export class SkyWeatherSystem {
  readonly skyMesh: THREE.Mesh;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly fog: THREE.FogExp2;
  private skyMat: THREE.ShaderMaterial;
  private rainPoints: THREE.Points;
  private emberPoints: THREE.Points;
  private lightningTimer = 0;
  private lightningFlash = 0;
  private weatherChangeTimer = 110;

  constructor(scene: THREE.Scene, quality: GraphicsQuality) {
    // Atmospheric Sky Dome Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x3a6fa8) },
        uHorizonColor: { value: new THREE.Color(0xcfdce6) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1cc) },
        uNightFactor: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));

          // Sun or Moon disc & halo
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 10.0) * 0.32;
          col += uSunColor * smoothstep(0.9965, 0.9992, sunDot) * 1.45;

          // Subtle twinkling starfield at night
          if (uNightFactor > 0.05 && dir.y > 0.06) {
            vec3 cell = floor(dir * 260.0);
            float r = hash(cell);
            if (r > 0.993) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + r * 90.0);
              col += vec3(0.85, 0.9, 1.0) * twinkle * uNightFactor * smoothstep(0.06, 0.28, dir.y);
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(720, 28, 18), this.skyMat);
    this.skyMesh.renderOrder = -100;
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // Primary Sun/Moon Shadow Light
    this.sunLight = new THREE.DirectionalLight(0xfff4dd, 2.2);
    this.sunLight.castShadow = true;
    this.applyShadowQuality(quality);
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Ambient Hemisphere Bounce + Warm Fill for Realistic Shadows & Metal Highlights
    this.hemiLight = new THREE.HemisphereLight(0xb2d0eb, 0x625747, 0.95);
    scene.add(this.hemiLight);
    scene.add(new THREE.AmbientLight(0xfff1dc, 0.32));

    // Dynamic Zone + Weather Fog
    this.fog = new THREE.FogExp2(0xc4d2db, 0.0022);
    scene.fog = this.fog;

    // 3D Rain Streaks Particle Cloud
    const rainCount = quality === 'mobile' ? 450 : 1200;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 70;
      rainPos[i * 3 + 1] = Math.random() * 32;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xbdd1e2,
      size: 0.22,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);

    // Atmospheric Fireflies (Villages Night) / Embers (Blighted Lands)
    const emberCount = quality === 'mobile' ? 120 : 280;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 65;
      emberPos[i * 3 + 1] = 0.6 + Math.random() * 14;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xf2c86b,
      size: 0.28,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.visible = false;
    scene.add(this.emberPoints);
  }

  applyShadowQuality(quality: GraphicsQuality): void {
    const mapSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(mapSize, mapSize);
    const d = quality === 'mobile' ? 52 : 84;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    worldTimeHours: number,
    zone: ZoneDef,
    weather: WeatherType,
    onWeatherRoll?: (nextWeather: WeatherType) => void,
    onThunder?: () => void,
  ): { isNight: boolean } {
    this.skyMesh.position.copy(playerPos);
    this.skyMat.uniforms.uTime.value = elapsed;

    // Periodic organic weather evolution
    this.weatherChangeTimer -= dt;
    if (this.weatherChangeTimer <= 0 && onWeatherRoll) {
      this.weatherChangeTimer = 95 + Math.random() * 85;
      const roll = Math.random();
      const next: WeatherType =
        zone.id === 'blighted_lands'
          ? roll < 0.55
            ? 'fog'
            : 'storm'
          : roll < 0.55
            ? 'clear'
            : roll < 0.76
              ? 'fog'
              : roll < 0.92
                ? 'rain'
                : 'storm';
      onWeatherRoll(next);
    }

    // Sun angle from 0..24h (6:00 rise, 12:00 zenith, 18:00 set)
    const angle = ((worldTimeHours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle) * 0.85;
    const sunZ = -0.35;
    const isNight = sunY < -0.05;

    const lightDir = isNight
      ? new THREE.Vector3(-sunX, Math.max(0.25, -sunY), -sunZ).normalize()
      : new THREE.Vector3(sunX, Math.max(0.14, sunY), sunZ).normalize();

    this.sunLight.position.set(
      playerPos.x + lightDir.x * 110,
      playerPos.y + lightDir.y * 110,
      playerPos.z + lightDir.z * 110,
    );
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    this.skyMat.uniforms.uSunDir.value.copy(lightDir);

    // Day/Dawn/Dusk/Night Color Interpolation
    const dayAmount = THREE.MathUtils.clamp((sunY + 0.12) / 0.5, 0, 1);
    const duskFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY) / 0.28, 0, 1);
    const nightFactor = 1 - dayAmount;
    this.skyMat.uniforms.uNightFactor.value = nightFactor;

    const topCol = new THREE.Color(0x0b1020)
      .lerp(new THREE.Color(0x3a6da8), dayAmount)
      .lerp(new THREE.Color(0x393c57), duskFactor * 0.4);

    const horizonCol = new THREE.Color(0x161d2e)
      .lerp(new THREE.Color(0xcfdce5), dayAmount)
      .lerp(new THREE.Color(0xe68d4c), duskFactor * 0.75);

    const zoneTint = new THREE.Color(zone.fogColor);
    const blightMix =
      zone.id === 'blighted_lands' ? 0.65 : zone.id === 'deep_wilds' ? 0.3 : 0.08;
    topCol.lerp(zoneTint, blightMix);
    horizonCol.lerp(zoneTint, blightMix * 0.9);

    if (weather === 'rain' || weather === 'storm') {
      topCol.multiplyScalar(0.62);
      horizonCol.lerp(new THREE.Color(0x5f6b74), 0.55);
    } else if (weather === 'fog') {
      horizonCol.lerp(new THREE.Color(0xa9b3b8), 0.42);
    }

    // Lightning flash during storm
    if (weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 9 + Math.random() * 14;
        this.lightningFlash = 1.0;
        onThunder?.();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);

    this.skyMat.uniforms.uTopColor.value.copy(topCol);
    this.skyMat.uniforms.uHorizonColor.value.copy(horizonCol);
    this.skyMat.uniforms.uSunColor.value
      .setHex(isNight ? 0xc2d6f0 : duskFactor > 0.4 ? 0xffb66b : 0xfff5d9);

    // Light Intensities
    const weatherDim = weather === 'storm' ? 0.55 : weather === 'rain' ? 0.72 : 1.0;
    this.sunLight.intensity =
      (isNight ? 0.42 : 0.65 + dayAmount * 1.65) * weatherDim + this.lightningFlash * 2.2;
    this.sunLight.color.setHex(
      isNight ? 0x8eaee0 : duskFactor > 0.35 ? 0xffbc7a : 0xfff4dd,
    );

    this.hemiLight.intensity = (0.34 + dayAmount * 0.52) * weatherDim;
    this.hemiLight.color.copy(topCol).lerp(new THREE.Color(0xffffff), 0.35);
    this.hemiLight.groundColor.setHex(isNight ? 0x1c1c22 : 0x4e483c);

    // Exponential Fog adapted to zone & weather
    const weatherFogBoost =
      weather === 'fog' ? 0.0042 : weather === 'storm' ? 0.0034 : weather === 'rain' ? 0.0022 : 0;
    this.fog.color.copy(horizonCol);
    this.fog.density = zone.fogDensity + weatherFogBoost + nightFactor * 0.0012;

    // Rain Particles Update
    const isRaining = weather === 'rain' || weather === 'storm';
    this.rainPoints.visible = isRaining;
    if (isRaining) {
      this.rainPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      const posArr = this.rainPoints.geometry.attributes.position.array as Float32Array;
      const fallSpeed = weather === 'storm' ? 32 : 24;
      for (let i = 0; i < posArr.length; i += 3) {
        posArr[i + 1] -= fallSpeed * dt;
        if (posArr[i + 1] < -2) {
          posArr[i + 1] = 28 + Math.random() * 6;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Embers in Blighted Lands OR Fireflies at Night in Outskirts/Villages
    const showEmbers = zone.id === 'blighted_lands';
    const showFireflies = !showEmbers && isNight && !isRaining && zone.id !== 'city_center';
    this.emberPoints.visible = showEmbers || showFireflies;
    if (this.emberPoints.visible) {
      this.emberPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      const mat = this.emberPoints.material as THREE.PointsMaterial;
      mat.color.setHex(showEmbers ? 0xe86b35 : 0xd8f285);
      const arr = this.emberPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += (showEmbers ? 1.4 : Math.sin(elapsed * 2 + i) * 0.45) * dt;
        if (arr[i + 1] > 14) arr[i + 1] = 0.5;
        if (arr[i + 1] < 0.4) arr[i + 1] = 10;
      }
      this.emberPoints.geometry.attributes.position.needsUpdate = true;
    }

    return { isNight };
  }

  dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.emberPoints.geometry.dispose();
    (this.emberPoints.material as THREE.Material).dispose();
  }
}
