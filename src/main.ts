import * as THREE from 'three';
import { Environment } from './environment';
import { LevelManager, LEVEL_CONFIGS } from './level';
import { Character3D } from './character';
import { PhysicsSystem } from './physics';
import { BotController } from './bot';
import { FollowCamera } from './camera';
import { InputController } from './controls';
import { UIManager } from './ui';
import { ConfettiSystem } from './confetti';
import { sounds } from './audio';
import { PLAYER_COLORS } from './types';

export class Game {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private cameraSystem: FollowCamera;
  private environment: Environment;
  private level: LevelManager;
  private physics: PhysicsSystem;
  private input: InputController;
  private ui: UIManager;
  private confetti: ConfettiSystem;

  private characters: Character3D[] = [];
  private bots: BotController[] = [];
  private player!: Character3D;

  private state: 'START' | 'PLAYING' | 'END' = 'START';
  private currentLevel: number = 1;
  private clock: THREE.Clock;
  private playerSpeed: number = 7.6;
  private finishZ: number = 132; // finish line Z coordinate

  constructor() {
    this.clock = new THREE.Clock();
    this.scene = new THREE.Scene();

    const urlParams = new URLSearchParams(window.location.search);
    const lvlParam = parseInt(urlParams.get('level') || '1', 10);
    this.currentLevel = isNaN(lvlParam) ? 1 : Math.max(lvlParam, 1);

    // 1. Setup Three.js WebGLRenderer
    const container = document.getElementById('canvas-container')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    // 2. Systems
    this.cameraSystem = new FollowCamera();
    this.environment = new Environment(this.scene);
    this.level = new LevelManager(this.scene, this.currentLevel);
    this.physics = new PhysicsSystem(this.level);
    this.input = new InputController();
    this.confetti = new ConfettiSystem(this.scene);

    this.ui = new UIManager({
      onRestart: () => this.restartGame(),
      onNextLevel: () => this.startNextLevel(),
      onSelectLevel: (lvl: number) => this.selectLevel(lvl)
    });

    const initCfg = LEVEL_CONFIGS[(this.currentLevel - 1) % LEVEL_CONFIGS.length];
    this.ui.setLevel(this.currentLevel, initCfg.name);
    this.environment.setTheme(this.currentLevel);

    this.initCharacters();
    this.setupWindowResize();

    // Start render loop
    requestAnimationFrame(this.loop.bind(this));
  }

  private initCharacters() {
    // Remove existing characters from scene if any
    for (const c of this.characters) {
      this.scene.remove(c.group);
    }
    this.characters = [];
    this.bots = [];

    // Starting positions on Platform 1: side by side with Player in center view
    const startPositions = [
      new THREE.Vector3(0, 0.2, -6),    // Player (Blue)
      new THREE.Vector3(-3.2, 0.2, -6), // Bot 1 (Red)
      new THREE.Vector3(3.2, 0.2, -6),  // Bot 2 (Green)
      new THREE.Vector3(-6.4, 0.2, -6)  // Bot 3 (Yellow)
    ];

    for (let i = 0; i < 4; i++) {
      const char = new Character3D(i);
      char.group.position.copy(startPositions[i]);
      this.scene.add(char.group);
      this.characters.push(char);

      if (i === 0) {
        this.player = char;
      } else {
        const bot = new BotController(char, this.level, this.physics, i);
        this.bots.push(bot);
      }
    }
  }

  private restartGame() {
    this.level.buildLevel(this.currentLevel);
    this.initCharacters();
    this.confetti.clear();
    this.cameraSystem.reset();
    this.state = 'START';
    this.input.hasStartedGame = false;
    this.ui.showStartPrompt();
    this.ui.hideEndModal();
  }

  private selectLevel(lvl: number) {
    this.currentLevel = Math.max(lvl, 1);
    const cfg = LEVEL_CONFIGS[(this.currentLevel - 1) % LEVEL_CONFIGS.length];
    this.environment.setTheme(this.currentLevel);
    this.ui.setLevel(this.currentLevel, cfg.name);

    // Update browser URL without reload
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('level', this.currentLevel.toString());
    window.history.replaceState({}, '', newUrl.toString());

    this.restartGame();
  }

  private startNextLevel() {
    this.selectLevel(this.currentLevel + 1);
  }

  private setupWindowResize() {
    window.addEventListener('resize', () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.renderer.setSize(width, height);
      this.cameraSystem.onResize(width, height);
    });
  }

  private loop() {
    requestAnimationFrame(this.loop.bind(this));

    const dt = Math.min(this.clock.getDelta(), 0.1);

    // State Transitions
    if (this.state === 'START') {
      if (this.input.hasStartedGame) {
        this.state = 'PLAYING';
        this.ui.hideStartPrompt();
      }
    }

    if (this.state === 'PLAYING') {
      // 1. Player movement from input
      const moveVec = this.input.update();
      if (moveVec.lengthSq() > 0.001) {
        this.physics.moveCharacter(this.player, moveVec, this.playerSpeed, dt);
      }

      // 2. AI Bot updates
      const botSpeedMult = 1.0 + Math.min(this.currentLevel - 1, 5) * 0.05;
      for (const bot of this.bots) {
        bot.update(dt, this.characters, botSpeedMult);
      }

      // 3. Brick pickups & PvP collisions
      for (const char of this.characters) {
        this.physics.handleBrickCollection(char);
      }
      this.physics.handleCharacterCollisions(this.characters);

      // 4. Track Leader & Award Golden Crown
      let leaderChar = this.characters[0];
      let maxZ = -Infinity;
      for (const char of this.characters) {
        if (char.group.position.z > maxZ) {
          maxZ = char.group.position.z;
          leaderChar = char;
        }
      }
      for (const char of this.characters) {
        char.isLeader = char === leaderChar;
      }

      // 5. Update UI progress track
      const zPositions = this.characters.map(c => c.group.position.z);
      this.ui.updateTrackProgress(zPositions, this.finishZ);

      // 6. Check finish line crossing
      for (const char of this.characters) {
        if (char.group.position.z >= this.finishZ) {
          this.handleFinish(char);
          break;
        }
      }
    }

    // Update characters (animations, backpack sway, stun stars)
    for (const char of this.characters) {
      char.update(dt);
    }

    // Update level animations (brick respawns, step pop animations)
    this.level.update(dt);

    // Update confetti particles
    this.confetti.update(dt);

    // Update environment (sun follow & clouds)
    this.environment.update(dt, this.player.group.position);

    // Update third-person follow camera (with cinematic podium transition on finish)
    this.cameraSystem.update(dt, this.player.group.position, this.player.brickCount, this.state === 'END');

    // Render frame
    this.renderer.render(this.scene, this.cameraSystem.camera);
  }

  private handleFinish(winner: Character3D) {
    this.state = 'END';

    // Sort characters by final Z position
    const sorted = [...this.characters].sort((a, b) => b.group.position.z - a.group.position.z);

    // Winner gets placed on 1st place podium, 2nd on 2nd, 3rd on 3rd
    const p1Pos = this.level.podiumPositions.first;
    const p2Pos = this.level.podiumPositions.second;
    const p3Pos = this.level.podiumPositions.third;

    sorted[0].group.position.copy(p1Pos);
    sorted[0].group.rotation.y = Math.PI; // Face towards camera!
    sorted[0].isDancing = true;

    if (sorted[1]) {
      sorted[1].group.position.copy(p2Pos);
      sorted[1].group.rotation.y = Math.PI;
    }
    if (sorted[2]) {
      sorted[2].group.position.copy(p3Pos);
      sorted[2].group.rotation.y = Math.PI;
    }

    // Confetti explosion around the podium!
    this.confetti.burst(p1Pos, 220);

    const isPlayerWin = winner.id === 0;
    if (isPlayerWin) {
      sounds.playVictoryFanfare();
    } else {
      sounds.playDefeat();
    }

    const rankings = sorted.map(c => ({
      id: c.id,
      name: c.id === 0 ? 'Jij' : `Bot ${c.id} (${c.colorConfig.name})`,
      color: c.colorConfig.css
    }));

    setTimeout(() => {
      this.ui.showEndModal(isPlayerWin, rankings);
    }, 1200);
  }
}

// Instantiate game on load
window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
