import * as THREE from 'three';
import { Character3D } from './character';
import { LevelManager } from './level';
import { BridgeData, PlatformData } from './types';
import { sounds } from './audio';

export interface CharacterLocation {
  type: 'PLATFORM' | 'BRIDGE';
  platform?: PlatformData;
  bridge?: BridgeData;
}

export class PhysicsSystem {
  private level: LevelManager;
  private soundBlockedThrottle: Map<number, number> = new Map();

  constructor(level: LevelManager) {
    this.level = level;
  }

  // Determine which platform or bridge a character is currently standing on
  public getCharacterLocation(pos: THREE.Vector3): CharacterLocation {
    // 1. Check bridges first (they span between platforms in Z)
    for (const b of this.level.bridges) {
      const minX = b.startPos.x - b.width / 2;
      const maxX = b.startPos.x + b.width / 2;
      const minZ = b.startPos.z - 0.2;
      const maxZ = b.endPos.z; // strictly before bridge end threshold

      if (pos.x >= minX && pos.x <= maxX && pos.z >= minZ && pos.z < maxZ) {
        return { type: 'BRIDGE', bridge: b };
      }
    }

    // 2. Check platforms
    for (const p of this.level.platforms) {
      const halfW = p.width / 2;
      const halfL = p.length / 2;
      const minX = p.center.x - halfW;
      const maxX = p.center.x + halfW;
      const minZ = p.center.z - halfL;
      const maxZ = p.center.z + halfL;

      if (pos.x >= minX - 1.0 && pos.x <= maxX + 1.0 && pos.z >= minZ - 0.2 && pos.z <= maxZ + 0.5) {
        return { type: 'PLATFORM', platform: p };
      }
    }

    // Default to closest platform
    let closestP = this.level.platforms[0];
    let minDist = Infinity;
    for (const p of this.level.platforms) {
      const d = pos.distanceTo(p.center);
      if (d < minDist) {
        minDist = d;
        closestP = p;
      }
    }
    return { type: 'PLATFORM', platform: closestP };
  }

  // Get reliable platform ID by position
  public getPlatformId(pos: THREE.Vector3): number {
    for (const p of this.level.platforms) {
      const halfL = p.length / 2;
      if (pos.z >= p.center.z - halfL - 0.5 && pos.z <= p.center.z + halfL + 0.5) {
        return p.id;
      }
    }
    for (const b of this.level.bridges) {
      if (pos.z >= b.startPos.z && pos.z < b.endPos.z) {
        return b.fromPlatformId;
      }
    }
    return 0;
  }

  // Resolve movement, ramp incline, bridge rails, barrier checks, and boundary clamping
  public moveCharacter(char: Character3D, moveDir: THREE.Vector3, speed: number, dt: number) {
    if (char.isStunned || char.isDancing) return;

    if (moveDir.lengthSq() > 0.001) {
      moveDir.normalize();
      // Target rotation towards movement direction
      const targetRot = Math.atan2(moveDir.x, moveDir.z);
      // Smooth angular interpolation
      let diff = targetRot - char.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      char.group.rotation.y += diff * Math.min(dt * 15, 1);
    }

    const currentPos = char.group.position;
    const deltaMove = moveDir.clone().multiplyScalar(speed * dt);
    const nextPos = currentPos.clone().add(deltaMove);

    const loc = this.getCharacterLocation(currentPos);

    if (loc.type === 'PLATFORM' && loc.platform) {
      char.isClimbingLadder = false;
      const p = loc.platform;
      const halfW = p.width / 2 - 0.5;
      const halfL = p.length / 2 - 0.5;

      // Platform floor height
      nextPos.y = p.center.y + 0.2;

      // Clamp X within platform width
      nextPos.x = THREE.MathUtils.clamp(nextPos.x, p.center.x - halfW, p.center.x + halfW);

      // Back edge clamping (cannot run backwards off platform unless entering an incoming bridge)
      const platformBackEdge = p.center.z - p.length / 2;
      if (nextPos.z < platformBackEdge) {
        if (p.id > 0) {
          const incomingBridges = this.level.bridges.filter(b => b.toPlatformId === p.id);
          const enteringIncoming = incomingBridges.find(b => {
            const bMinX = b.endPos.x - b.width / 2 + 0.3;
            const bMaxX = b.endPos.x + b.width / 2 - 0.3;
            return nextPos.x >= bMinX && nextPos.x <= bMaxX;
          });
          if (!enteringIncoming) {
            nextPos.z = platformBackEdge;
          }
        } else {
          nextPos.z = platformBackEdge;
        }
      }

      // Front edge (leading to next bridges or finish)
      const frontEdge = p.center.z + halfL;
      if (nextPos.z > frontEdge) {
        // Can only cross front edge if entering an adjoining bridge
        const adjoiningBridges = this.level.bridges.filter(b => b.fromPlatformId === p.id);
        let enteringBridge: BridgeData | null = null;

        for (const b of adjoiningBridges) {
          const bMinX = b.startPos.x - b.width / 2 + 0.3;
          const bMaxX = b.startPos.x + b.width / 2 - 0.3;
          if (nextPos.x >= bMinX && nextPos.x <= bMaxX) {
            enteringBridge = b;
            break;
          }
        }

        if (!enteringBridge) {
          // Blocked by platform front railing
          nextPos.z = frontEdge;
        }
      }
    } else if (loc.type === 'BRIDGE' && loc.bridge) {
      const b = loc.bridge;
      char.isClimbingLadder = b.type === 'LADDER' && char.isMoving;
      const halfW = b.width / 2 - 0.45; // clearance from side rails

      // Clamp X strictly within bridge rails
      nextPos.x = THREE.MathUtils.clamp(nextPos.x, b.startPos.x - halfW, b.startPos.x + halfW);

      // Ramp incline height: linear progression from startPos to endPos
      const zProgress = (nextPos.z - b.startPos.z) / (b.endPos.z - b.startPos.z);

      // Step detection and barrier rule
      const stepIndex = Math.floor(zProgress * b.totalSteps);

      if (stepIndex >= 0 && stepIndex < b.totalSteps) {
        const step = b.steps[stepIndex];

        // Is this step already painted with our color?
        if (step.colorIndex !== char.id) {
          // Needs 1 brick to paint/overwrite
          if (char.brickCount > 0) {
            // Paint step in our color!
            char.setBrickCount(char.brickCount - 1);
            this.level.setStepColor(b, stepIndex, char.id);
            if (char.id === 0) {
              if (b.type === 'LADDER') {
                sounds.playLadderRung(stepIndex, b.totalSteps);
              } else {
                sounds.playPlaceStep(stepIndex, b.totalSteps);
              }
            }
          } else {
            // BLOCKADE: 0 bricks! Cannot advance onto this step!
            // Clamp position right before the step entrance
            const stepZStart = b.startPos.z + (stepIndex / b.totalSteps) * (b.endPos.z - b.startPos.z);
            if (nextPos.z >= stepZStart) {
              nextPos.z = Math.min(currentPos.z, stepZStart - 0.05);

              // Play bump/blocked sound for player (throttled)
              if (char.id === 0) {
                const now = performance.now();
                const last = this.soundBlockedThrottle.get(char.id) || 0;
                if (now - last > 400) {
                  sounds.playBlocked();
                  this.soundBlockedThrottle.set(char.id, now);
                }
              }
            }
          }
        }
      }

      // Re-calculate zProgress after barrier clamping
      const finalZProgress = THREE.MathUtils.clamp((nextPos.z - b.startPos.z) / (b.endPos.z - b.startPos.z), 0, 1.05);
      nextPos.y = b.startPos.y + finalZProgress * b.heightDiff + 0.2;

      // Check if crossing the top gate onto the destination platform
      if (nextPos.z >= b.endPos.z) {
        // Did this bridge get completed, or is the gate open?
        // If not open, check if all steps were painted
        if (!b.gateOpen && b.completedBy !== char.id) {
          // Blocked at the gate!
          nextPos.z = b.endPos.z - 0.1;
        } else {
          // Successfully entered next platform!
          this.level.activateColorOnPlatform(b.toPlatformId, char.id);
        }
      }
    }

    currentPos.copy(nextPos);
    this.handleModifierGates(char);
  }

  // Check and trigger modifier gates (+N / -N doors)
  public handleModifierGates(char: Character3D) {
    if (char.isStunned || char.isDancing) return;
    const charPos = char.group.position;

    for (const gate of this.level.gateManager.gates) {
      if (!gate.active || gate.cooldownTimer > 0) continue;

      const dx = Math.abs(charPos.x - gate.position.x);
      const dz = Math.abs(charPos.z - gate.position.z);
      const dy = Math.abs(charPos.y - gate.position.y);

      // Trigger zone
      if (dx < gate.width / 2 + 0.3 && dz < 0.9 && dy < 2.5) {
        gate.cooldownTimer = 4.0;
        gate.active = false;

        if (gate.value > 0) {
          // Positive gate (+N)
          char.setBrickCount(char.brickCount + gate.value);
          if (char.id === 0) {
            sounds.playPowerupGate();
          }
        } else {
          // Negative gate (-N)
          const penalty = Math.abs(gate.value);
          const lost = Math.min(penalty, char.brickCount);
          if (lost > 0) {
            char.setBrickCount(char.brickCount - lost);
            this.level.scatterNeutralBricks(gate.platformId, charPos, lost);
          }
          if (char.id === 0) {
            sounds.playPenaltyGate();
          }
        }
        break;
      }
    }
  }

  // Handle collecting bricks on platforms (both regular colored bricks and scattered grey bricks)
  public handleBrickCollection(char: Character3D) {
    if (char.isStunned || char.isDancing) return;

    const charPos = char.group.position;
    const collectRadiusSq = 1.25 * 1.25;

    // 1. Regular platform bricks
    for (const brick of this.level.bricks) {
      if (!brick.active || brick.colorIndex !== char.id) continue;

      const dSq = charPos.distanceToSquared(brick.mesh.position);
      if (dSq < collectRadiusSq) {
        brick.active = false;
        brick.mesh.visible = false;
        brick.respawnTime = 3.2; // respawn after 3.2s
        char.setBrickCount(char.brickCount + 1);

        if (char.id === 0) {
          sounds.playPickup();
        }
      }
    }

    // 2. Neutral grey bricks (anyone can pick up!)
    for (let i = this.level.neutralBricks.length - 1; i >= 0; i--) {
      const nbr = this.level.neutralBricks[i];
      if (!nbr.active) continue;

      const dSq = charPos.distanceToSquared(nbr.mesh.position);
      if (dSq < collectRadiusSq) {
        nbr.active = false;
        this.level.scene.remove(nbr.mesh);
        nbr.mesh.geometry.dispose();
        this.level.neutralBricks.splice(i, 1);

        char.setBrickCount(char.brickCount + 1);

        if (char.id === 0) {
          sounds.playPickup();
        }
      }
    }
  }

  // Handle PvP collisions between all active characters on the same platform
  public handleCharacterCollisions(characters: Character3D[]) {
    const collisionDistSq = 1.05 * 1.05;

    for (let i = 0; i < characters.length; i++) {
      for (let j = i + 1; j < characters.length; j++) {
        const c1 = characters[i];
        const c2 = characters[j];

        if (c1.isDancing || c2.isDancing) continue;

        const distSq = c1.group.position.distanceToSquared(c2.group.position);
        if (distSq < collisionDistSq) {
          // Check if both are on a platform (PvP primarily happens on platforms)
          const loc1 = this.getCharacterLocation(c1.group.position);
          const loc2 = this.getCharacterLocation(c2.group.position);

          if (loc1.type === 'PLATFORM' && loc2.type === 'PLATFORM' && loc1.platform && loc2.platform && loc1.platform.id === loc2.platform.id) {
            const platId = loc1.platform.id;

            if (c1.brickCount > c2.brickCount && !c2.isStunned) {
              // C1 knocks down C2!
              c2.knockDown(1.25);
              if (c2.brickCount > 0) {
                this.level.scatterNeutralBricks(platId, c2.group.position, c2.brickCount);
                c2.setBrickCount(0);
              }
              sounds.playKnockback();
              this.applyPushback(c1, c2);
            } else if (c2.brickCount > c1.brickCount && !c1.isStunned) {
              // C2 knocks down C1!
              c1.knockDown(1.25);
              if (c1.brickCount > 0) {
                this.level.scatterNeutralBricks(platId, c1.group.position, c1.brickCount);
                c1.setBrickCount(0);
              }
              sounds.playKnockback();
              this.applyPushback(c2, c1);
            } else if (c1.brickCount === c2.brickCount) {
              // Equal bricks: bounce off each other without falling
              this.applySoftBounce(c1, c2);
            }
          }
        }
      }
    }
  }

  private applyPushback(winner: Character3D, loser: Character3D) {
    const pushDir = new THREE.Vector3().subVectors(loser.group.position, winner.group.position);
    pushDir.y = 0;
    if (pushDir.lengthSq() < 0.001) pushDir.set(0, 0, 1);
    pushDir.normalize();
    loser.group.position.addScaledVector(pushDir, 0.8);
  }

  private applySoftBounce(c1: Character3D, c2: Character3D) {
    const pushDir = new THREE.Vector3().subVectors(c1.group.position, c2.group.position);
    pushDir.y = 0;
    if (pushDir.lengthSq() < 0.001) pushDir.set(1, 0, 0);
    pushDir.normalize();
    c1.group.position.addScaledVector(pushDir, 0.2);
    c2.group.position.addScaledVector(pushDir, -0.2);
  }
}
