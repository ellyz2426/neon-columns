// Environment system for Neon Columns VR
import { createSystem } from '@iwsdk/core';
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, EdgesGeometry, LineSegments, LineBasicMaterial,
  PointLight, AmbientLight, Color, FogExp2,
} from '@iwsdk/core';
import { state, COLOR_SCHEMES, on } from './game-system';

export class EnvironmentSystem extends createSystem({}) {
  private envGroup!: Group;
  private pillars: Group[] = [];
  private ceilLights: Mesh[] = [];
  private floorGlow!: Mesh;
  private gameLight!: PointLight;

  init() {
    this.envGroup = new Group();
    this.scene.add(this.envGroup);
    this.scene.background = new Color(0x020208);
    this.renderer.setClearColor(0x020208, 1);
    this.scene.fog = new FogExp2(0x020208, 0.15);
    this.scene.add(new AmbientLight(0x334466, 0.6));
    this.gameLight = new PointLight(0x00ffff, 1.5, 8);
    this.gameLight.position.set(0, 0.5, -1.0);
    this.scene.add(this.gameLight);
    this.buildFloor(); this.buildCeiling(); this.buildPillars(); this.buildCeilLights(); this.buildFloorGlow();
    on('game_start', () => this.applyTheme());
  }

  private buildFloor(): void {
    const f = new Mesh(new PlaneGeometry(10, 10), new MeshStandardMaterial({ color: 0x080818, metalness: 0.3, roughness: 0.7 }));
    f.rotation.x = -Math.PI / 2; f.position.y = -1.8; this.envGroup.add(f);
    const mat = new MeshBasicMaterial({ color: 0x1a1a3a, transparent: true, opacity: 0.3 });
    for (let i = -5; i <= 5; i++) {
      const xm = new Mesh(new BoxGeometry(10, 0.002, 0.002), mat); xm.position.set(0, -1.79, i); this.envGroup.add(xm);
      const zm = new Mesh(new BoxGeometry(0.002, 0.002, 10), mat); zm.position.set(i, -1.79, 0); this.envGroup.add(zm);
    }
  }

  private buildCeiling(): void {
    const c = new Mesh(new PlaneGeometry(10, 10), new MeshStandardMaterial({ color: 0x060616, metalness: 0.2, roughness: 0.8 }));
    c.rotation.x = Math.PI / 2; c.position.y = 2.5; this.envGroup.add(c);
    const bm = new MeshStandardMaterial({ color: 0x1a1a3a, emissive: new Color(0x111133), emissiveIntensity: 0.3 });
    for (const x of [-2, 2]) {
      const b = new Mesh(new BoxGeometry(0.06, 0.06, 10), bm); b.position.set(x, 2.44, 0); this.envGroup.add(b);
    }
    for (const z of [-3, 0, 3]) {
      const b = new Mesh(new BoxGeometry(4, 0.06, 0.06), bm); b.position.set(0, 2.44, z); this.envGroup.add(b);
    }
  }

  private buildPillars(): void {
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    const positions = [[-2.5,-1.8,-3],[2.5,-1.8,-3],[-2.5,-1.8,0],[2.5,-1.8,0],[-2.5,-1.8,3],[2.5,-1.8,3]];
    for (const [x, y, z] of positions) {
      const pg = new Group();
      const pillar = new Mesh(new CylinderGeometry(0.08,0.08,4.3,8), new MeshStandardMaterial({ color: 0x141428, metalness: 0.4, roughness: 0.6 }));
      pillar.position.set(0,2.15,0); pg.add(pillar);
      const edges = new LineSegments(new EdgesGeometry(new CylinderGeometry(0.085,0.085,4.3,8)), new LineBasicMaterial({ color: sc.accent, transparent: true, opacity: 0.3 }));
      edges.position.set(0,2.15,0); pg.add(edges);
      const cap = new Mesh(new SphereGeometry(0.05,8,8), new MeshBasicMaterial({ color: sc.accent, transparent: true, opacity: 0.4 }));
      cap.position.set(0,4.3,0); pg.add(cap);
      pg.position.set(x, y, z); this.envGroup.add(pg); this.pillars.push(pg);
    }
  }

  private buildCeilLights(): void {
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    const geo = new BoxGeometry(3, 0.02, 0.06);
    for (const [x,y,z] of [[-1,2.43,-1.5],[1,2.43,-1.5],[-1,2.43,1.5],[1,2.43,1.5]]) {
      const m = new Mesh(geo, new MeshBasicMaterial({ color: sc.accent, transparent: true, opacity: 0.4 }));
      m.position.set(x,y,z); this.envGroup.add(m); this.ceilLights.push(m);
    }
  }

  private buildFloorGlow(): void {
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    this.floorGlow = new Mesh(new PlaneGeometry(2,2), new MeshBasicMaterial({ color: sc.accent, transparent: true, opacity: 0.06 }));
    this.floorGlow.rotation.x = -Math.PI / 2; this.floorGlow.position.set(0, -1.78, -1.8);
    this.envGroup.add(this.floorGlow);
  }

  private applyTheme(): void {
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    this.gameLight.color.setHex(sc.accent);
    for (const p of this.pillars) p.traverse(ch => {
      if (ch instanceof LineSegments) (ch.material as LineBasicMaterial).color.setHex(sc.accent);
      if (ch instanceof Mesh && ch.material instanceof MeshBasicMaterial) ch.material.color.setHex(sc.accent);
    });
    for (const l of this.ceilLights) (l.material as MeshBasicMaterial).color.setHex(sc.accent);
    (this.floorGlow.material as MeshBasicMaterial).color.setHex(sc.accent);
  }

  update(_delta: number, time: number) {
    for (let i = 0; i < this.ceilLights.length; i++) {
      (this.ceilLights[i].material as MeshBasicMaterial).opacity = Math.sin(time * 0.8 + i * 1.5) * 0.1 + 0.4;
    }
    if (this.floorGlow) (this.floorGlow.material as MeshBasicMaterial).opacity = Math.sin(time * 0.5) * 0.02 + 0.06;
    if (state.playing) this.gameLight.intensity = 1.5 + Math.sin(time * 0.3) * 0.2;
    this.applyTheme();
  }
}

// Need Vector3 for pillar positioning
import { Vector3 } from '@iwsdk/core';
