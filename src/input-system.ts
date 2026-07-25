// Input handling for Neon Columns VR
import { createSystem, InputComponent } from '@iwsdk/core';
import { state, COLS, rotatePiece, canPlacePiece, hardDrop, emit } from './game-system';

export class InputSystem extends createSystem({}) {
  private keyHeld: Record<string, boolean> = {};
  private repTimers: Record<string, number> = {};
  private stickCD = 0;
  private btnCD: Record<string, number> = {};

  init() {
    window.addEventListener('keydown', (e) => this.onDown(e));
    window.addEventListener('keyup', (e) => this.onUp(e));
  }

  private onDown(e: KeyboardEvent): void {
    if (this.keyHeld[e.code]) return;
    this.keyHeld[e.code] = true;
    this.repTimers[e.code] = -0.18;
    this.act(e.code);
  }

  private onUp(e: KeyboardEvent): void {
    this.keyHeld[e.code] = false;
    delete this.repTimers[e.code];
    if (e.code === 'ArrowDown' || e.code === 'KeyS') state.softDropping = false;
  }

  private act(code: string): void {
    if (!state.playing || state.gameOver) return;
    if (state.paused) {
      if (code === 'Escape' || code === 'KeyP') { state.paused = false; emit('unpause'); }
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (state.mode !== 'zen') { state.paused = true; emit('pause'); }
      return;
    }
    if (state.matchPhase || state.gravityPhase || !state.currentPiece) return;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveH(-1); break;
      case 'ArrowRight': case 'KeyD': this.moveH(1); break;
      case 'ArrowUp': case 'KeyW': rotatePiece(); break;
      case 'ArrowDown': case 'KeyS': state.softDropping = true; break;
      case 'Space': hardDrop(); break;
    }
  }

  private moveH(dir: number): void {
    if (!state.currentPiece) return;
    const nc = state.currentCol + dir;
    if (nc >= 0 && nc < COLS && canPlacePiece(nc, state.currentRow)) {
      state.currentCol = nc; emit('piece_move');
    }
  }

  update(delta: number) {
    for (const code of Object.keys(this.repTimers)) {
      if (!this.keyHeld[code]) continue;
      this.repTimers[code] += delta;
      if (this.repTimers[code] >= 0.07) {
        this.repTimers[code] = 0;
        if (code === 'ArrowLeft' || code === 'KeyA') this.moveH(-1);
        if (code === 'ArrowRight' || code === 'KeyD') this.moveH(1);
      }
    }
    // XR input
    if (this.stickCD > 0) this.stickCD -= delta;
    for (const k of Object.keys(this.btnCD)) if (this.btnCD[k] > 0) this.btnCD[k] -= delta;

    try {
      const right = this.input.xr.gamepads.right;
      const left = this.input.xr.gamepads.left;

      if (right && this.stickCD <= 0) {
        const stick = right.getAxesValues(InputComponent.Thumbstick);
        if (stick) {
          if (stick.x < -0.5) { this.moveH(-1); this.stickCD = 0.15; }
          else if (stick.x > 0.5) { this.moveH(1); this.stickCD = 0.15; }
          state.softDropping = stick.y > 0.5;
          if (stick.y < -0.5) { rotatePiece(); this.stickCD = 0.2; }
        }
      }

      if (left && this.stickCD <= 0) {
        const stick = left.getAxesValues(InputComponent.Thumbstick);
        if (stick) {
          if (stick.x < -0.5) { this.moveH(-1); this.stickCD = 0.15; }
          else if (stick.x > 0.5) { this.moveH(1); this.stickCD = 0.15; }
        }
      }

      if (right) {
        if (right.getButtonDown(InputComponent.A_Button)) rotatePiece();
        if (right.getButtonDown(InputComponent.B_Button)) hardDrop();
      }
      if (left) {
        if (left.getButtonDown(InputComponent.X_Button)) {
          if (state.playing && !state.gameOver) {
            state.paused = !state.paused;
            emit(state.paused ? 'pause' : 'unpause');
          }
        }
      }
      if (right?.getButtonDown(InputComponent.Trigger)) rotatePiece();
    } catch { /* XR not available */ }
  }
}
