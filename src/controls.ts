import * as THREE from 'three';

export class InputController {
  public moveVector: THREE.Vector3 = new THREE.Vector3();
  public isInteracting: boolean = false;
  public hasStartedGame: boolean = false;

  // Keyboard keys
  private keys: { [key: string]: boolean } = {};

  // Joystick elements
  private joystickContainer: HTMLElement | null = null;
  private joystickBase: HTMLElement | null = null;
  private joystickThumb: HTMLElement | null = null;

  private joystickActive: boolean = false;
  private joystickStartPos: { x: number; y: number } = { x: 0, y: 0 };
  private joystickCurrentPos: { x: number; y: number } = { x: 0, y: 0 };
  private maxRadius: number = 55;

  constructor() {
    this.setupKeyboardListeners();
    this.createJoystickDOM();
    this.setupPointerListeners();
  }

  private setupKeyboardListeners() {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      this.keys[e.key.toLowerCase()] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
        this.hasStartedGame = true;
      }
    });

    window.addEventListener('keyup', (e: KeyboardEvent) => {
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  private createJoystickDOM() {
    this.joystickContainer = document.createElement('div');
    this.joystickContainer.id = 'joystick-container';
    this.joystickContainer.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 100;
      user-select: none;
      -webkit-user-select: none;
    `;

    this.joystickBase = document.createElement('div');
    this.joystickBase.style.cssText = `
      position: absolute;
      width: 110px;
      height: 110px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.28);
      border: 3px solid rgba(255, 255, 255, 0.7);
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.15);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      transform: translate(-50%, -50%);
      display: none;
      pointer-events: none;
    `;

    this.joystickThumb = document.createElement('div');
    this.joystickThumb.style.cssText = `
      position: absolute;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #64b5f6, #1976d2);
      border: 2px solid #ffffff;
      box-shadow: 0 3px 12px rgba(25, 118, 210, 0.4);
      transform: translate(-50%, -50%);
      top: 50%;
      left: 50%;
      pointer-events: none;
    `;

    this.joystickBase.appendChild(this.joystickThumb);
    this.joystickContainer.appendChild(this.joystickBase);
    document.body.appendChild(this.joystickContainer);
  }

  private setupPointerListeners() {
    const handleStart = (clientX: number, clientY: number) => {
      // Ignore if clicking UI buttons (e.g. mute, restart, modals)
      const target = document.elementFromPoint(clientX, clientY);
      if (target && (target.tagName === 'BUTTON' || target.closest('button') || target.closest('.ui-interactive'))) {
        return;
      }

      this.joystickActive = true;
      this.isInteracting = true;
      this.hasStartedGame = true;
      this.joystickStartPos = { x: clientX, y: clientY };
      this.joystickCurrentPos = { x: clientX, y: clientY };

      if (this.joystickBase) {
        this.joystickBase.style.left = `${clientX}px`;
        this.joystickBase.style.top = `${clientY}px`;
        this.joystickBase.style.display = 'block';
      }
      if (this.joystickThumb) {
        this.joystickThumb.style.left = '50%';
        this.joystickThumb.style.top = '50%';
      }
    };

    const handleMove = (clientX: number, clientY: number) => {
      if (!this.joystickActive) return;

      this.joystickCurrentPos = { x: clientX, y: clientY };
      const dx = clientX - this.joystickStartPos.x;
      const dy = clientY - this.joystickStartPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const angle = Math.atan2(dy, dx);
      const clampedDist = Math.min(dist, this.maxRadius);

      const thumbX = Math.cos(angle) * clampedDist;
      const thumbY = Math.sin(angle) * clampedDist;

      if (this.joystickThumb) {
        this.joystickThumb.style.left = `calc(50% + ${thumbX}px)`;
        this.joystickThumb.style.top = `calc(50% + ${thumbY}px)`;
      }

      const normalizedDist = clampedDist / this.maxRadius;
      // In 3D space looking along +Z:
      // Screen Up is +Z, Screen Down is -Z
      // Screen Right is -X, Screen Left is +X
      const forward = -Math.sin(angle) * normalizedDist;
      const right = Math.cos(angle) * normalizedDist;
      this.moveVector.set(-right, 0, forward);
    };

    const handleEnd = () => {
      this.joystickActive = false;
      this.isInteracting = false;
      if (this.joystickBase) {
        this.joystickBase.style.display = 'none';
      }
      this.moveVector.set(0, 0, 0);
    };

    // Touch events
    window.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleStart(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    window.addEventListener('touchmove', (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    window.addEventListener('touchend', () => {
      handleEnd();
    });

    window.addEventListener('touchcancel', () => {
      handleEnd();
    });

    // Mouse events
    window.addEventListener('mousedown', (e: MouseEvent) => {
      if (e.button === 0) {
        handleStart(e.clientX, e.clientY);
      }
    });

    window.addEventListener('mousemove', (e: MouseEvent) => {
      handleMove(e.clientX, e.clientY);
    });

    window.addEventListener('mouseup', () => {
      handleEnd();
    });
  }

  public update(): THREE.Vector3 {
    let kX = 0;
    let kZ = 0;

    if (this.keys['w'] || this.keys['arrowup']) kZ += 1;
    if (this.keys['s'] || this.keys['arrowdown']) kZ -= 1;
    if (this.keys['a'] || this.keys['arrowleft']) kX += 1; // Left on screen (+X)
    if (this.keys['d'] || this.keys['arrowright']) kX -= 1; // Right on screen (-X)

    if (kX !== 0 || kZ !== 0) {
      this.moveVector.set(kX, 0, kZ).normalize();
      return this.moveVector;
    }

    if (this.joystickActive) {
      return this.moveVector;
    }

    this.moveVector.set(0, 0, 0);
    return this.moveVector;
  }
}
