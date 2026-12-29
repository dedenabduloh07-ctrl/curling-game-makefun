// Mouse and keyboard for aiming, charging weight and sweeping.
// The tracker only records intent; main.js decides what it means in
// each phase of the game.

import { STAGE } from './config.js';

export class InputTracker {
  constructor(canvas, onFirstGesture) {
    this.canvas = canvas;
    this.mouse = { x: STAGE.width / 2, y: STAGE.height / 2, down: false, moved: false };
    this.keys = new Set();
    this.pressed = new Set(); // keys that went down since last frame
    this.onFirstGesture = onFirstGesture;
    this.gestureSeen = false;

    canvas.addEventListener('mousemove', (event) => {
      const pos = this.toStage(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.moved = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      this.noteGesture();
      const pos = this.toStage(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.pressed.add('MouseDown');
    });
    window.addEventListener('mouseup', () => {
      if (this.mouse.down) this.pressed.add('MouseUp');
      this.mouse.down = false;
    });
    window.addEventListener('keydown', (event) => {
      this.noteGesture();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      this.pressed.add(event.code + 'Up');
    });
  }

  noteGesture() {
    if (!this.gestureSeen) {
      this.gestureSeen = true;
      this.onFirstGesture();
    }
  }

  toStage(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
      y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
    };
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Sweeping: hold Space, hold the mouse, or mash S for extra effort.
  sweepHeld() {
    return this.mouse.down || this.keys.has('Space') || this.keys.has('KeyS');
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.moved = false;
  }
}
