// Effects system for Neon Columns VR
import { createSystem } from '@iwsdk/core';
import { Group, Mesh, SphereGeometry, MeshBasicMaterial, Vector3 } from '@iwsdk/core';
import { state, on, GEM_COLORS, COLOR_SCHEMES, BOARD_Z } from './game-system';

interface Particle { mesh: Mesh; vel: Vector3; life: number; maxLife: number; }

export class EffectsSystem extends createSystem({}) {
  private pGroup!: Group;
  private particles: Particle[] = [];
  private orbs: Mesh[] = [];

  init() {
    this.pGroup = new Group();
    this.scene.add(this.pGroup);
    this.makeOrbs();
    on('gems_cleared', (cl: unknown, _p: unknown, ch: unknown) => this.burst(cl as number, ch as number));
    on('match_found', (ct: unknown) => this.flash(ct as number));
    on('game_over', () => this.dust());
    on('level_up', () => this.celebrate());
    on('achievement_unlocked', () => this.sparkle());
    on('magic_clear', (c: unknown) => this.wave(c as number));
    on('hard_drop', () => this.impact());
  }

  private makeOrbs(): void {
    const geo = new SphereGeometry(0.015, 8, 6);
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    for (let i = 0; i < 20; i++) {
      const mat = new MeshBasicMaterial({ color: sc.accent, transparent: true, opacity: 0.3 + Math.random() * 0.3 });
      const orb = new Mesh(geo, mat);
      orb.position.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, BOARD_Z - 0.5 - Math.random() * 2);
      orb.userData.baseY = orb.position.y;
      orb.userData.phase = Math.random() * Math.PI * 2;
      orb.userData.speed = 0.3 + Math.random() * 0.5;
      this.scene.add(orb); this.orbs.push(orb);
    }
  }

  private spawn(pos: Vector3, color: number, speed = 1): void {
    const m = new Mesh(new SphereGeometry(0.008, 4, 4), new MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    m.position.copy(pos); this.pGroup.add(m);
    this.particles.push({ mesh: m, vel: new Vector3((Math.random()-.5)*.8*speed, (Math.random()-.5)*.8*speed, (Math.random()-.5)*.3*speed), life: 1, maxLife: 0.5 + Math.random() * 0.5 });
  }

  private burst(count: number, chain: number): void {
    const n = Math.min(count * 3 + chain * 5, 60);
    for (let i = 0; i < n; i++) this.spawn(new Vector3((Math.random()-.5)*0.5, (Math.random()-.5)*0.5, BOARD_Z), GEM_COLORS[Math.floor(Math.random()*GEM_COLORS.length)], 1 + chain * 0.3);
  }
  private flash(count: number): void { for (let i = 0; i < count * 2; i++) this.spawn(new Vector3((Math.random()-.5)*0.5, (Math.random()-.5)*0.5, BOARD_Z+0.05), 0xffffff, 0.5); }
  private celebrate(): void { for (let i = 0; i < 40; i++) this.spawn(new Vector3(0, 0, BOARD_Z+0.1), GEM_COLORS[Math.floor(Math.random()*GEM_COLORS.length)], 2); }
  private dust(): void { for (let i = 0; i < 30; i++) this.spawn(new Vector3((Math.random()-.5)*1.5, -0.5, BOARD_Z), 0x444466, 0.5); }
  private sparkle(): void { for (let i = 0; i < 20; i++) this.spawn(new Vector3((Math.random()-.5)*0.5, 0.5+Math.random()*0.5, BOARD_Z+0.2), 0xffcc00, 1.5); }
  private wave(ci: number): void { const c = GEM_COLORS[ci] ?? 0xffffff; for (let i = 0; i < 50; i++) { const a = (i/50)*Math.PI*2; this.spawn(new Vector3(Math.cos(a)*0.5, Math.sin(a)*0.5, BOARD_Z+0.1), c, 1.5); } }
  private impact(): void { for (let i = 0; i < 8; i++) this.spawn(new Vector3((Math.random()-.5)*0.2, -1.0, BOARD_Z+0.05), 0x666688, 0.8); }

  update(delta: number, time: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= delta / p.maxLife;
      if (p.life <= 0) { this.pGroup.remove(p.mesh); this.particles.splice(i, 1); continue; }
      p.mesh.position.addScaledVector(p.vel, delta); p.vel.y -= delta * 0.5;
      (p.mesh.material as MeshBasicMaterial).opacity = p.life * p.life; p.mesh.scale.setScalar(p.life);
    }
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    for (const o of this.orbs) {
      o.position.y = o.userData.baseY + Math.sin(time * o.userData.speed + o.userData.phase) * 0.15;
      (o.material as MeshBasicMaterial).color.setHex(sc.accent);
    }
  }
}
