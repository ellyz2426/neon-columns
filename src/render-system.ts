// 3D rendering for Neon Columns VR
import {
  createSystem,
} from '@iwsdk/core';
import {
  Mesh,
  BoxGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  EdgesGeometry,
  LineSegments,
  LineBasicMaterial,
  Group,
  Vector3,
  Color,
} from '@iwsdk/core';

import {
  state,
  COLS,
  ROWS,
  CELL_SIZE,
  BOARD_X_OFFSET,
  BOARD_Y_OFFSET,
  BOARD_Z,
  GEM_COLORS,
  COLOR_SCHEMES,
  on,
  getDropRow,
} from './game-system';

const GEM_SCALE = 0.07;
const GEM_INNER_SCALE = 0.055;

function createGemMesh(colorIndex: number): Group {
  const group = new Group();
  const color = colorIndex === 7 ? 0xffffff : GEM_COLORS[colorIndex] ?? 0xffffff;
  const innerGeo = new OctahedronGeometry(GEM_INNER_SCALE, 0);
  const innerMat = new MeshStandardMaterial({
    color, emissive: new Color(color), emissiveIntensity: 0.6,
    metalness: 0.3, roughness: 0.4, transparent: true, opacity: 0.9,
  });
  group.add(new Mesh(innerGeo, innerMat));
  const edgeGeo = new EdgesGeometry(new OctahedronGeometry(GEM_SCALE, 0));
  group.add(new LineSegments(edgeGeo, new LineBasicMaterial({ color, transparent: true, opacity: 0.8 })));
  if (colorIndex === 7) {
    const ringGeo = new CylinderGeometry(GEM_SCALE * 1.3, GEM_SCALE * 1.3, 0.005, 16);
    const ring = new Mesh(ringGeo, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }
  group.userData.colorIndex = colorIndex;
  return group;
}

function cellToWorld(row: number, col: number): Vector3 {
  return new Vector3(
    BOARD_X_OFFSET + col * CELL_SIZE,
    -(BOARD_Y_OFFSET + row * CELL_SIZE),
    BOARD_Z
  );
}

export class RenderSystem extends createSystem({}) {
  private boardGroup!: Group;
  private gemMeshes: (Group | null)[][] = [];
  private curMeshes: Group[] = [];
  private ghostMeshes: Group[] = [];
  private nextMeshes: Group[] = [];
  private borderMesh!: LineSegments;
  private matchFlashT = 0;
  private shakeI = 0;
  private nextPos = new Vector3(
    BOARD_X_OFFSET + (COLS + 1.5) * CELL_SIZE,
    -(BOARD_Y_OFFSET + 1 * CELL_SIZE),
    BOARD_Z
  );

  init() {
    this.boardGroup = new Group();
    this.scene.add(this.boardGroup);
    this.buildBackboard();
    this.buildGrid();
    this.gemMeshes = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (let i = 0; i < 3; i++) {
      const a = new Group(); a.visible = false; this.boardGroup.add(a); this.curMeshes.push(a);
      const b = new Group(); b.visible = false; this.boardGroup.add(b); this.ghostMeshes.push(b);
      const c = new Group(); c.visible = false; this.boardGroup.add(c); this.nextMeshes.push(c);
    }
    on('game_start', () => this.clearBoard());
    on('match_found', () => { this.matchFlashT = 0; });
    on('piece_lock', () => { this.shakeI = 0.003; });
    on('hard_drop', () => { this.shakeI = 0.006; });
    on('level_up', () => { this.shakeI = 0.008; });
    on('game_over', () => { this.shakeI = 0.015; });
    on('gems_cleared', (_c: unknown, _p: unknown, ch: unknown) => { this.shakeI = 0.004 * (ch as number); });
  }

  private buildBackboard(): void {
    const w = COLS * CELL_SIZE + 0.02, h = ROWS * CELL_SIZE + 0.02;
    const bg = new Mesh(
      new BoxGeometry(w, h, 0.01),
      new MeshStandardMaterial({ color: 0x050510, transparent: true, opacity: 0.85, metalness: 0.2, roughness: 0.8 })
    );
    bg.position.set(0, 0, BOARD_Z - 0.01);
    this.boardGroup.add(bg);
    const scheme = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    this.borderMesh = new LineSegments(
      new EdgesGeometry(new BoxGeometry(w + 0.01, h + 0.01, 0.005)),
      new LineBasicMaterial({ color: scheme.accent, transparent: true, opacity: 0.7 })
    );
    this.borderMesh.position.set(0, 0, BOARD_Z - 0.005);
    this.boardGroup.add(this.borderMesh);
  }

  private buildGrid(): void {
    const mat = new MeshBasicMaterial({ color: 0x222244, transparent: true, opacity: 0.2 });
    const sx = BOARD_X_OFFSET - CELL_SIZE / 2;
    const sy = -(BOARD_Y_OFFSET - CELL_SIZE / 2);
    const ex = BOARD_X_OFFSET + (COLS - 0.5) * CELL_SIZE;
    const ey = -(BOARD_Y_OFFSET + (ROWS - 0.5) * CELL_SIZE);
    for (let c = 0; c <= COLS; c++) {
      const m = new Mesh(new BoxGeometry(0.001, Math.abs(ey - sy), 0.001), mat);
      m.position.set(sx + c * CELL_SIZE, (sy + ey) / 2, BOARD_Z - 0.005);
      this.boardGroup.add(m);
    }
    for (let r = 0; r <= ROWS; r++) {
      const m = new Mesh(new BoxGeometry(Math.abs(ex - sx), 0.001, 0.001), mat);
      m.position.set((sx + ex) / 2, sy - r * CELL_SIZE, BOARD_Z - 0.005);
      this.boardGroup.add(m);
    }
  }

  private clearBoard(): void {
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (this.gemMeshes[r]?.[c]) { this.boardGroup.remove(this.gemMeshes[r][c]!); this.gemMeshes[r][c] = null; }
      }
  }

  private syncGems(): void {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const v = state.board[r]?.[c] ?? -1;
      const ex = this.gemMeshes[r]?.[c] ?? null;
      if (v === -1) {
        if (ex) { this.boardGroup.remove(ex); this.gemMeshes[r][c] = null; }
      } else {
        if (!ex || ex.userData.colorIndex !== v) {
          if (ex) this.boardGroup.remove(ex);
          const g = createGemMesh(v); g.position.copy(cellToWorld(r, c));
          this.boardGroup.add(g); this.gemMeshes[r][c] = g;
        } else { ex.position.copy(cellToWorld(r, c)); }
        const gem = this.gemMeshes[r][c];
        if (gem && state.matchPhase && state.matchedCells.has(`${r},${c}`)) {
          const fl = Math.sin(this.matchFlashT * 20) * 0.5 + 0.5;
          gem.scale.setScalar(1 + fl * 0.3);
          gem.traverse(ch => { if (ch instanceof Mesh && ch.material instanceof MeshStandardMaterial) ch.material.emissiveIntensity = 0.6 + fl * 1.5; });
        } else if (gem) {
          gem.scale.setScalar(1);
          gem.traverse(ch => { if (ch instanceof Mesh && ch.material instanceof MeshStandardMaterial) ch.material.emissiveIntensity = 0.6; });
        }
      }
    }
  }

  private syncPiece(time: number): void {
    if (!state.currentPiece || !state.playing) {
      for (const m of this.curMeshes) m.visible = false;
      for (const m of this.ghostMeshes) m.visible = false;
      return;
    }
    for (let i = 0; i < 3; i++) {
      const ci = state.currentPiece[i]; const m = this.curMeshes[i];
      if (m.userData.colorIndex !== ci) {
        while (m.children.length) m.remove(m.children[0]);
        const g = createGemMesh(ci); for (const ch of [...g.children]) m.add(ch); m.userData.colorIndex = ci;
      }
      m.position.copy(cellToWorld(state.currentRow + i, state.currentCol));
      m.visible = state.currentRow + i >= 0; m.rotation.y = time * 0.5;
    }
    const gr = getDropRow();
    for (let i = 0; i < 3; i++) {
      const ci = state.currentPiece[i]; const m = this.ghostMeshes[i];
      if (m.userData.colorIndex !== ci) {
        while (m.children.length) m.remove(m.children[0]);
        const g = createGemMesh(ci);
        for (const ch of [...g.children]) {
          m.add(ch);
          if (ch instanceof Mesh && ch.material instanceof MeshStandardMaterial) { ch.material = ch.material.clone(); ch.material.opacity = 0.25; ch.material.emissiveIntensity = 0.2; }
          else if (ch instanceof Mesh && ch.material instanceof MeshBasicMaterial) { ch.material = ch.material.clone(); ch.material.opacity = 0.15; }
          else if (ch instanceof LineSegments && ch.material instanceof LineBasicMaterial) { ch.material = ch.material.clone(); ch.material.opacity = 0.15; }
        }
        m.userData.colorIndex = ci;
      }
      m.position.copy(cellToWorld(gr + i, state.currentCol));
      m.visible = gr + i >= 0 && gr !== state.currentRow;
    }
  }

  private syncNext(): void {
    if (!state.nextPiece || !state.playing) { for (const m of this.nextMeshes) m.visible = false; return; }
    for (let i = 0; i < 3; i++) {
      const ci = state.nextPiece[i]; const m = this.nextMeshes[i];
      if (m.userData.colorIndex !== ci) {
        while (m.children.length) m.remove(m.children[0]);
        const g = createGemMesh(ci); for (const ch of [...g.children]) m.add(ch); m.userData.colorIndex = ci;
      }
      m.position.set(this.nextPos.x, this.nextPos.y - i * CELL_SIZE, this.nextPos.z);
      m.visible = true;
    }
  }

  update(delta: number, time: number) {
    this.matchFlashT += delta;
    if (this.shakeI > 0) {
      this.boardGroup.position.set((Math.random() - 0.5) * this.shakeI, (Math.random() - 0.5) * this.shakeI, 0);
      this.shakeI *= 0.9;
      if (this.shakeI < 0.0001) { this.shakeI = 0; this.boardGroup.position.set(0, 0, 0); }
    }
    this.syncGems(); this.syncPiece(time); this.syncNext();
    const sc = COLOR_SCHEMES[state.colorScheme] || COLOR_SCHEMES.cyan;
    (this.borderMesh.material as LineBasicMaterial).color.setHex(sc.accent);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const gem = this.gemMeshes[r]?.[c];
      if (gem && gem.userData.colorIndex === 7) {
        gem.rotation.y = time * 2; gem.rotation.x = Math.sin(time * 1.5) * 0.3;
        const hue = (time * 0.5) % 1;
        gem.traverse(ch => { if (ch instanceof Mesh && ch.material instanceof MeshStandardMaterial) { ch.material.emissive.setHSL(hue, 1, 0.5); ch.material.color.setHSL(hue, 1, 0.7); } });
      }
    }
  }
}
