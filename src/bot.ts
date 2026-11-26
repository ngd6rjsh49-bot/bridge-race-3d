import * as THREE from 'three';
import { Character3D } from './character';
import { LevelManager } from './level';
import { PhysicsSystem } from './physics';
import { BridgeData, PlatformData } from './types';

export type BotState = 'COLLECTING' | 'GOING_TO_BRIDGE' | 'BUILDING_BRIDGE' | 'RETURNING';

export class BotController {
  public character: Character3D;
  private level: LevelManager;
  private physics: PhysicsSystem;

  public state: BotState = 'COLLECTING';
  public targetBrickCount: number = 10;
  private selectedBridge: BridgeData | null = null;
  private targetPosition: THREE.Vector3 = new THREE.Vector3();
  private baseSpeed: number = 7.2;

  // Bot personality traits
  private aggressiveness: number = 0.5; // 0 = peaceful/evader, 1 = aggressive hunter
  private patience: number = 0.5; // determines min/max target brick threshold
  private retargetTimer: number = 0;

  constructor(character: Character3D, level: LevelManager, physics: PhysicsSystem, botIndex: number) {
    this.character = character;
    this.level = level;
    this.physics = physics;

    // Configure distinct bot personalities
    if (botIndex === 1) {
      // Red: Aggressive, collects high stacks, steals bridges
      this.aggressiveness = 0.85;
      this.patience = 0.8;
      this.baseSpeed = 7.4;
    } else if (botIndex === 2) {
      // Green: Balanced, systematic, builds dedicated bridges
      this.aggressiveness = 0.45;
      this.patience = 0.5;
      this.baseSpeed = 7.1;
    } else {
      // Yellow: Nimble, quick cycles, low stacks, evades combat
      this.aggressiveness = 0.2;
      this.patience = 0.25;
      this.baseSpeed = 7.5;
    }

    this.resetTargetBricks();
  }

  private resetTargetBricks() {
    const minBricks = Math.floor(6 + this.patience * 4); // 6..10
    const maxBricks = Math.floor(10 + this.patience * 8); // 10..18
    this.targetBrickCount = Math.floor(minBricks + Math.random() * (maxBricks - minBricks + 1));
  }

  public update(dt: number, allCharacters: Character3D[], speedMultiplier: number = 1.0) {
    if (this.character.isStunned || this.character.isDancing) return;

    const currentPos = this.character.group.position;
    const currentPlatId = this.physics.getPlatformId(currentPos);
    this.retargetTimer -= dt;

    const speed = this.baseSpeed * speedMultiplier;
    let moveDir = new THREE.Vector3();

    // Check if on finish platform
    if (currentPlatId === 3) {
      // Run to finish podium!
      const podiumPos = this.level.podiumPositions.first;
      moveDir.subVectors(podiumPos, currentPos);
      moveDir.y = 0;
      this.physics.moveCharacter(this.character, moveDir, speed, dt);
      return;
    }

    // STATE MACHINE
    switch (this.state) {
      case 'COLLECTING': {
        // Did we collect enough bricks?
        if (this.character.brickCount >= this.targetBrickCount) {
          this.state = 'GOING_TO_BRIDGE';
          this.selectBestBridge(currentPlatId);
          break;
        }

        // Opportunistic Modifier Gate awareness (+N gates)
        for (const g of this.level.gateManager.gates) {
          if (g.active && g.platformId === currentPlatId && g.value > 0) {
            const d = currentPos.distanceTo(g.position);
            if (d < 10.0) {
              moveDir.subVectors(g.position, currentPos);
              moveDir.y = 0;
              break;
            }
          }
        }
        if (moveDir.lengthSq() > 0.001) break;

        // Combat awareness: check nearby players
        const combatTarget = this.checkCombatOpportunities(allCharacters, currentPos);
        if (combatTarget) {
          moveDir.copy(combatTarget);
          break;
        }

        // Find best brick to pick up on current platform
        if (this.retargetTimer <= 0 || currentPos.distanceTo(this.targetPosition) < 0.6) {
          this.retargetTimer = 0.4;
          this.targetPosition = this.findBestBrick(currentPlatId, currentPos);
        }

        moveDir.subVectors(this.targetPosition, currentPos);
        moveDir.y = 0;

        // Avoid negative modifier gates (-N) if nearby
        for (const g of this.level.gateManager.gates) {
          if (g.active && g.platformId === currentPlatId && g.value < 0) {
            const d = currentPos.distanceTo(g.position);
            if (d < 3.2) {
              const avoidDir = new THREE.Vector3().subVectors(currentPos, g.position);
              avoidDir.y = 0;
              avoidDir.normalize();
              moveDir.addScaledVector(avoidDir, 1.8);
            }
          }
        }
        break;
      }

      case 'GOING_TO_BRIDGE': {
        // Ensure we have a valid bridge for current platform
        if (!this.selectedBridge || this.selectedBridge.fromPlatformId !== currentPlatId) {
          this.selectBestBridge(currentPlatId);
        }

        if (!this.selectedBridge) {
          this.state = 'COLLECTING';
          break;
        }

        const bridgeStart = this.selectedBridge.startPos;
        // Move towards entrance of bridge
        moveDir.subVectors(bridgeStart, currentPos);
        moveDir.y = 0;

        // Once at bridge entrance, start building up
        if (currentPos.distanceTo(bridgeStart) < 1.2 || (currentPos.z >= bridgeStart.z && Math.abs(currentPos.x - bridgeStart.x) < this.selectedBridge.width / 2)) {
          this.state = 'BUILDING_BRIDGE';
        }
        break;
      }

      case 'BUILDING_BRIDGE': {
        if (!this.selectedBridge) {
          this.state = 'COLLECTING';
          break;
        }

        // Check if our bricks ran out AND bridge is not finished yet
        if (this.character.brickCount <= 0 && !this.selectedBridge.gateOpen && this.selectedBridge.completedBy !== this.character.id) {
          this.state = 'RETURNING';
          break;
        }

        // Check if we arrived firmly on the destination platform!
        if (currentPos.z >= this.selectedBridge.endPos.z + 1.8) {
          // We crossed through the gate onto the next platform!
          this.resetTargetBricks();
          this.selectedBridge = null;
          this.state = 'COLLECTING';
          break;
        }

        // Run forward up the bridge and through the gate
        const targetPos = new THREE.Vector3(
          this.selectedBridge.endPos.x,
          this.selectedBridge.endPos.y,
          this.selectedBridge.endPos.z + 2.5
        );
        moveDir.subVectors(targetPos, currentPos);
        moveDir.y = 0;
        break;
      }

      case 'RETURNING': {
        if (!this.selectedBridge) {
          this.state = 'COLLECTING';
          break;
        }

        // Run back down towards platform
        const platformPos = new THREE.Vector3(
          this.selectedBridge.startPos.x,
          this.selectedBridge.startPos.y,
          this.selectedBridge.startPos.z - 2.5
        );
        moveDir.subVectors(platformPos, currentPos);
        moveDir.y = 0;

        if (currentPos.z <= this.selectedBridge.startPos.z - 0.5) {
          this.resetTargetBricks();
          this.selectedBridge = null;
          this.state = 'COLLECTING';
        }
        break;
      }
    }

    // Apply movement & physics
    if (moveDir.lengthSq() > 0.001) {
      this.physics.moveCharacter(this.character, moveDir, speed, dt);
    }
  }

  // Find closest active own-color brick or neutral grey brick
  private findBestBrick(platformId: number, currentPos: THREE.Vector3): THREE.Vector3 {
    let closestPos = new THREE.Vector3(currentPos.x, currentPos.y, currentPos.z + 1);
    let minDistSq = Infinity;

    // 1. Check neutral grey bricks first (valuable free bricks!)
    for (const nbr of this.level.neutralBricks) {
      if (nbr.active && nbr.platformId === platformId) {
        const dSq = currentPos.distanceToSquared(nbr.mesh.position);
        if (dSq < minDistSq) {
          minDistSq = dSq;
          closestPos.copy(nbr.mesh.position);
        }
      }
    }

    // 2. Check regular own-color bricks
    for (const b of this.level.bricks) {
      if (b.active && b.platformId === platformId && b.colorIndex === this.character.id) {
        const dSq = currentPos.distanceToSquared(b.mesh.position);
        if (dSq < minDistSq) {
          minDistSq = dSq;
          closestPos.copy(b.mesh.position);
        }
      }
    }

    return closestPos;
  }

  // Select best bridge from current platform
  private selectBestBridge(platformId: number) {
    const availableBridges = this.level.bridges.filter(b => b.fromPlatformId === platformId);
    if (availableBridges.length === 0) return;

    // Prefer bridge already started by this bot
    for (const b of availableBridges) {
      const ownedSteps = b.steps.filter(s => s.colorIndex === this.character.id).length;
      if (ownedSteps > 0 && b.completedBy === null) {
        this.selectedBridge = b;
        return;
      }
    }

    // If aggressive, sometimes try to steal an enemy's bridge or pick the bridge with highest steps
    if (this.aggressiveness > 0.6 && Math.random() < 0.4) {
      const enemyBridges = availableBridges.filter(b => b.completedBy === null && b.steps.some(s => s.colorIndex !== null && s.colorIndex !== this.character.id));
      if (enemyBridges.length > 0) {
        this.selectedBridge = enemyBridges[Math.floor(Math.random() * enemyBridges.length)];
        return;
      }
    }

    // Prefer unstarted bridge
    const emptyBridges = availableBridges.filter(b => b.steps.every(s => s.colorIndex === null));
    if (emptyBridges.length > 0) {
      this.selectedBridge = emptyBridges[Math.floor(Math.random() * emptyBridges.length)];
      return;
    }

    // Otherwise pick random available bridge
    this.selectedBridge = availableBridges[Math.floor(Math.random() * availableBridges.length)];
  }

  // Check combat: hunt smaller stacks if aggressive, flee bigger stacks
  private checkCombatOpportunities(allCharacters: Character3D[], currentPos: THREE.Vector3): THREE.Vector3 | null {
    for (const other of allCharacters) {
      if (other.id === this.character.id || other.isStunned || other.isDancing) continue;

      const d = currentPos.distanceTo(other.group.position);
      if (d < 3.5) {
        // If other has significantly more bricks, EVADE!
        if (other.brickCount > this.character.brickCount) {
          const fleeDir = new THREE.Vector3().subVectors(currentPos, other.group.position);
          fleeDir.y = 0;
          fleeDir.normalize();
          return fleeDir;
        }

        // If we have more bricks and high aggressiveness, ATTACK!
        if (this.character.brickCount > other.brickCount && Math.random() < this.aggressiveness) {
          const attackDir = new THREE.Vector3().subVectors(other.group.position, currentPos);
          attackDir.y = 0;
          attackDir.normalize();
          return attackDir;
        }
      }
    }
    return null;
  }
}
