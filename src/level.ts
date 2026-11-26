import * as THREE from 'three';
import { PlatformData, BridgeData, BridgeStep, BrickItem, BridgeType, PLAYER_COLORS, NEUTRAL_COLOR } from './types';
import { ModifierGateManager } from './gate';
import { sounds } from './audio';

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  themeIndex: number;
  p1ToP2Type: BridgeType;
  p2ToP3Type: BridgeType;
  p3ToFinishType: BridgeType;
  p1Steps: number;
  p2Steps: number;
  p3Steps: number;
  p1Gates: { value: number; x: number }[];
  p2Gates: { value: number; x: number }[];
  p3Gates: { value: number; x: number }[];
}

export const LEVEL_CONFIGS: LevelConfig[] = [
  {
    id: 1,
    name: "Ladder Rush",
    subtitle: "Beklim de ladders direct naar Platform 2!",
    themeIndex: 1,
    p1ToP2Type: 'LADDER', // LADDERS DIRECT OP HET EERSTE NIVEAU!
    p2ToP3Type: 'STAIRS',
    p3ToFinishType: 'STAIRS',
    p1Steps: 16,
    p2Steps: 18,
    p3Steps: 20,
    p1Gates: [{ value: 6, x: 5.5 }, { value: -7, x: -5.5 }],
    p2Gates: [{ value: 8, x: -5.0 }, { value: -6, x: 5.0 }],
    p3Gates: [{ value: 10, x: 0 }]
  },
  {
    id: 2,
    name: "Sunset Ladder Wall",
    subtitle: "Overwin de trappen en beklim de torenladder!",
    themeIndex: 2,
    p1ToP2Type: 'STAIRS',
    p2ToP3Type: 'LADDER', // Hoge torenladder op Platform 2 -> 3
    p3ToFinishType: 'STAIRS',
    p1Steps: 18,
    p2Steps: 16,
    p3Steps: 20,
    p1Gates: [{ value: 8, x: -5.5 }, { value: -8, x: 5.5 }],
    p2Gates: [{ value: 10, x: -5.0 }, { value: -7, x: 5.0 }],
    p3Gates: [{ value: 12, x: 0 }]
  },
  {
    id: 3,
    name: "Double Ladder Ascent",
    subtitle: "Twee opeenvolgende ladderzones!",
    themeIndex: 3,
    p1ToP2Type: 'LADDER', // Ladders op Platform 1 -> 2
    p2ToP3Type: 'LADDER', // Én ladders op Platform 2 -> 3!
    p3ToFinishType: 'STAIRS',
    p1Steps: 16,
    p2Steps: 16,
    p3Steps: 22,
    p1Gates: [{ value: 10, x: 5.5 }, { value: -8, x: -5.5 }],
    p2Gates: [{ value: 12, x: -5.0 }, { value: -8, x: 5.0 }],
    p3Gates: [{ value: 15, x: 0 }]
  },
  {
    id: 4,
    name: "Extreme Sky Climber",
    subtitle: "Het ultieme ladder-parcours!",
    themeIndex: 4,
    p1ToP2Type: 'LADDER',
    p2ToP3Type: 'LADDER',
    p3ToFinishType: 'LADDER', // Zelfs de finishbrug is een ladder!
    p1Steps: 18,
    p2Steps: 18,
    p3Steps: 20,
    p1Gates: [{ value: 12, x: 5.5 }, { value: -10, x: -5.5 }],
    p2Gates: [{ value: 15, x: -5.0 }, { value: -12, x: 5.0 }],
    p3Gates: [{ value: 20, x: 0 }]
  }
];

export class LevelManager {
  public scene: THREE.Scene;
  public platforms: PlatformData[] = [];
  public bridges: BridgeData[] = [];
  public bricks: BrickItem[] = [];
  public neutralBricks: BrickItem[] = [];
  public gateManager: ModifierGateManager;
  public finishPodiumPlatform!: PlatformData;
  public podiumPositions: { first: THREE.Vector3; second: THREE.Vector3; third: THREE.Vector3 } = {
    first: new THREE.Vector3(0, 19.5, 142),
    second: new THREE.Vector3(-3.2, 18.9, 142),
    third: new THREE.Vector3(3.2, 18.5, 142)
  };

  // Materials reuse for performance
  private platformTopMat!: THREE.MeshStandardMaterial;
  private platformSideMat!: THREE.MeshStandardMaterial;
  private bridgeRailMat!: THREE.MeshStandardMaterial;
  private stepBaseMat!: THREE.MeshStandardMaterial;
  private stepColorMats: THREE.MeshStandardMaterial[] = [];
  private brickColorMats: THREE.MeshStandardMaterial[] = [];
  private neutralMat!: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, levelNumber: number = 1) {
    this.scene = scene;
    this.gateManager = new ModifierGateManager(this.scene);
    this.initMaterials();
    this.buildLevel(levelNumber);
  }

  private initMaterials() {
    this.platformTopMat = new THREE.MeshStandardMaterial({
      color: 0xf5f7fa,
      roughness: 0.25,
      metalness: 0.05
    });

    this.platformSideMat = new THREE.MeshStandardMaterial({
      color: 0xdce2ec,
      roughness: 0.5,
      metalness: 0.1
    });

    this.bridgeRailMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.1
    });

    this.stepBaseMat = new THREE.MeshStandardMaterial({
      color: 0xe0e6ed,
      roughness: 0.6,
      metalness: 0.05
    });

    this.neutralMat = new THREE.MeshStandardMaterial({
      color: NEUTRAL_COLOR.primary,
      roughness: 0.35,
      metalness: 0.1
    });

    for (const col of PLAYER_COLORS) {
      this.stepColorMats.push(
        new THREE.MeshStandardMaterial({
          color: col.primary,
          roughness: 0.3,
          metalness: 0.1
        })
      );
      this.brickColorMats.push(
        new THREE.MeshStandardMaterial({
          color: col.primary,
          roughness: 0.3,
          metalness: 0.1
        })
      );
    }
  }

  public clear() {
    for (const p of this.platforms) {
      this.scene.remove(p.mesh);
    }
    for (const b of this.bridges) {
      this.scene.remove(b.meshGroup);
    }
    for (const br of this.bricks) {
      this.scene.remove(br.mesh);
    }
    for (const nbr of this.neutralBricks) {
      this.scene.remove(nbr.mesh);
    }
    this.gateManager.clear();
    this.platforms = [];
    this.bridges = [];
    this.bricks = [];
    this.neutralBricks = [];
  }

  public buildLevel(levelNumber: number) {
    this.clear();

    const cfg = LEVEL_CONFIGS[(levelNumber - 1) % LEVEL_CONFIGS.length];

    const stepsP1toP2 = cfg.p1Steps;
    const stepsP2toP3 = cfg.p2Steps;
    const stepsP3toFinish = cfg.p3Steps;

    // 1. Build Platform 1 (Starting Platform)
    const p1 = this.createPlatform(0, new THREE.Vector3(0, 0, 0), 32, 24, 2);
    // Platform 1 has all 4 player colors active immediately
    p1.colorActive = [true, true, true, true];
    this.platforms.push(p1);

    // 2. Bridges P1 -> P2 (4 paths side by side: Ladders or Stairs according to level config)
    const bridge1Length = 24;
    const p2ZStart = 12 + bridge1Length; // Z = 36
    const p2CenterZ = p2ZStart + 12; // Z = 48
    const bridge1Spacing = 6.4;
    const bridge1XPositions = [-bridge1Spacing * 1.5, -bridge1Spacing * 0.5, bridge1Spacing * 0.5, bridge1Spacing * 1.5];

    for (let i = 0; i < 4; i++) {
      const b = this.createBridge(
        i,
        0,
        1,
        new THREE.Vector3(bridge1XPositions[i], 0, 12),
        new THREE.Vector3(bridge1XPositions[i], 6, p2ZStart),
        3.6,
        stepsP1toP2,
        cfg.p1ToP2Type
      );
      this.bridges.push(b);
    }

    // 3. Platform 2
    const p2 = this.createPlatform(1, new THREE.Vector3(0, 6, p2CenterZ), 28, 24, 2);
    p2.colorActive = [false, false, false, false]; // activated upon arrival!
    this.platforms.push(p2);

    // 4. Bridges P2 -> P3 (3 paths side by side: Ladders or Stairs according to level config)
    const bridge2LengthZ = 16;
    const p2ZEnd = p2CenterZ + 12; // Z = 60
    const p3ZStart = p2ZEnd + bridge2LengthZ; // Z = 76
    const p3CenterZ = p3ZStart + 12; // Z = 88
    const bridge2Spacing = 7.0;
    const bridge2XPositions = [-bridge2Spacing, 0, bridge2Spacing];

    for (let i = 0; i < 3; i++) {
      const b = this.createBridge(
        4 + i,
        1,
        2,
        new THREE.Vector3(bridge2XPositions[i], 6, p2ZEnd),
        new THREE.Vector3(bridge2XPositions[i], 12, p3ZStart),
        3.8,
        stepsP2toP3,
        cfg.p2ToP3Type
      );
      this.bridges.push(b);
    }

    // 5. Platform 3
    const p3 = this.createPlatform(2, new THREE.Vector3(0, 12, p3CenterZ), 24, 24, 2);
    p3.colorActive = [false, false, false, false]; // activated upon arrival!
    this.platforms.push(p3);

    // 6. Bridge P3 -> Finish Podium
    const bridge3Length = 26;
    const p3ZEnd = p3CenterZ + 12; // Z = 100
    const finishZStart = p3ZEnd + bridge3Length; // Z = 126
    const finishCenterZ = finishZStart + 12; // Z = 138

    const finalBridge = this.createBridge(
      7,
      2,
      3,
      new THREE.Vector3(0, 12, p3ZEnd),
      new THREE.Vector3(0, 18, finishZStart),
      4.6,
      stepsP3toFinish,
      cfg.p3ToFinishType
    );
    this.bridges.push(finalBridge);

    // 7. Finish Podium Platform
    this.finishPodiumPlatform = this.createFinishPodium(new THREE.Vector3(0, 18, finishCenterZ), 22, 24, 2);
    this.platforms.push(this.finishPodiumPlatform);
    this.podiumPositions = {
      first: new THREE.Vector3(0, 19.5, finishCenterZ + 2),
      second: new THREE.Vector3(-3.2, 18.9, finishCenterZ + 2),
      third: new THREE.Vector3(3.2, 18.5, finishCenterZ + 2)
    };

    // 8. Spawn Modifier Gates from Level Configuration
    // Platform 1 gates
    for (let i = 0; i < cfg.p1Gates.length; i++) {
      this.gateManager.spawnGate(10 + i, 0, new THREE.Vector3(cfg.p1Gates[i].x, 0, 0), cfg.p1Gates[i].value, 3.2);
    }

    // Platform 2 gates
    for (let i = 0; i < cfg.p2Gates.length; i++) {
      this.gateManager.spawnGate(20 + i, 1, new THREE.Vector3(cfg.p2Gates[i].x, 6, p2CenterZ), cfg.p2Gates[i].value, 3.2);
    }

    // Platform 3 gates
    for (let i = 0; i < cfg.p3Gates.length; i++) {
      this.gateManager.spawnGate(30 + i, 2, new THREE.Vector3(cfg.p3Gates[i].x, 12, p3CenterZ), cfg.p3Gates[i].value, 3.4);
    }

    // 9. Populate bricks on platforms
    this.spawnBricksForPlatform(p1, 96);
    this.spawnBricksForPlatform(p2, 80);
    this.spawnBricksForPlatform(p3, 64);
  }

  private createPlatform(id: number, center: THREE.Vector3, width: number, length: number, height: number): PlatformData {
    const group = new THREE.Group();

    // Top deck
    const topGeo = new THREE.BoxGeometry(width, 0.4, length);
    const topMesh = new THREE.Mesh(topGeo, this.platformTopMat);
    topMesh.position.set(0, 0, 0);
    topMesh.receiveShadow = true;
    group.add(topMesh);

    // Outer border trim
    const trimGeo = new THREE.BoxGeometry(width + 0.6, 0.2, length + 0.6);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.3 });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.set(0, -0.2, 0);
    group.add(trimMesh);

    // Lower beveled body
    const bodyGeo = new THREE.BoxGeometry(width - 0.6, height, length - 0.6);
    const bodyMesh = new THREE.Mesh(bodyGeo, this.platformSideMat);
    bodyMesh.position.set(0, -height / 2 - 0.2, 0);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Floating pillars underneath
    const pillarGeo = new THREE.CylinderGeometry(0.8, 0.5, 12, 16);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.4 });
    const pillar1 = new THREE.Mesh(pillarGeo, pillarMat);
    pillar1.position.set(-width * 0.35, -height - 6, -length * 0.35);
    const pillar2 = new THREE.Mesh(pillarGeo, pillarMat);
    pillar2.position.set(width * 0.35, -height - 6, -length * 0.35);
    const pillar3 = new THREE.Mesh(pillarGeo, pillarMat);
    pillar3.position.set(0, -height - 6, length * 0.35);
    group.add(pillar1, pillar2, pillar3);

    group.position.copy(center);
    this.scene.add(group);

    return {
      id,
      center,
      width,
      length,
      height,
      mesh: group,
      gridMinX: center.x - width / 2 + 2,
      gridMaxX: center.x + width / 2 - 2,
      gridMinZ: center.z - length / 2 + 2,
      gridMaxZ: center.z + length / 2 - 2,
      colorActive: [true, true, true, true]
    };
  }

  private createBridge(
    id: number,
    fromPlatformId: number,
    toPlatformId: number,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    width: number,
    totalSteps: number,
    type: BridgeType = 'STAIRS'
  ): BridgeData {
    const meshGroup = new THREE.Group();

    const dx = endPos.x - startPos.x;
    const dy = endPos.y - startPos.y;
    const dz = endPos.z - startPos.z;
    const length = Math.sqrt(dz * dz + dy * dy);
    const angle = Math.atan2(dy, dz); // ramp angle

    const midX = (startPos.x + endPos.x) / 2;
    const midY = (startPos.y + endPos.y) / 2;
    const midZ = (startPos.z + endPos.z) / 2;

    const rampCenter = new THREE.Vector3(midX, midY, midZ);
    meshGroup.position.copy(rampCenter);
    meshGroup.rotation.x = -angle; // incline up along +Z

    const steps: BridgeStep[] = [];
    const stepLength = length / totalSteps;
    const stepWidth = width - 0.6;

    if (type === 'LADDER') {
      // 1. Two sturdy tubular side rails with chrome finish for the vertical ladder
      const railRadius = 0.18;
      const railCylGeo = new THREE.CylinderGeometry(railRadius, railRadius, length, 16);
      railCylGeo.rotateX(Math.PI / 2);
      const ladderRailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.15 });

      const leftLadderRail = new THREE.Mesh(railCylGeo, ladderRailMat);
      leftLadderRail.position.set(-width / 2 + railRadius, 0.28, 0);
      leftLadderRail.castShadow = true;
      meshGroup.add(leftLadderRail);

      const rightLadderRail = new THREE.Mesh(railCylGeo, ladderRailMat);
      rightLadderRail.position.set(width / 2 - railRadius, 0.28, 0);
      rightLadderRail.castShadow = true;
      meshGroup.add(rightLadderRail);

      // Top exit curved safety handles extending onto the destination platform
      const handleGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 12);
      const leftHandle = new THREE.Mesh(handleGeo, ladderRailMat);
      leftHandle.position.set(-width / 2 + railRadius, 0.8, length / 2);
      leftHandle.rotation.x = angle;
      meshGroup.add(leftHandle);

      const rightHandle = new THREE.Mesh(handleGeo, ladderRailMat);
      rightHandle.position.set(width / 2 - railRadius, 0.8, length / 2);
      rightHandle.rotation.x = angle;
      meshGroup.add(rightHandle);

      // 2. Ladder climbing wall backing surface
      const wallGeo = new THREE.BoxGeometry(width, 0.3, length);
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.5 });
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(0, -0.05, 0);
      wall.receiveShadow = true;
      wall.castShadow = true;
      meshGroup.add(wall);

      // 3. Cylindrical horizontal ladder rungs with metal brackets
      const rungRadius = 0.15;
      const rungWidth = width - railRadius * 2 - 0.05;
      const rungGeo = new THREE.CylinderGeometry(rungRadius, rungRadius, rungWidth, 16);
      rungGeo.rotateZ(Math.PI / 2); // horizontal bar

      // Uncolored rung material with nice metal sheen
      const unplacedRungMat = new THREE.MeshStandardMaterial({
        color: 0x90a4ae,
        metalness: 0.5,
        roughness: 0.3
      });

      for (let i = 0; i < totalSteps; i++) {
        const localZ = -length / 2 + (i + 0.5) * stepLength;
        const stepMesh = new THREE.Mesh(rungGeo, unplacedRungMat);
        stepMesh.position.set(0, 0.28, localZ);
        stepMesh.receiveShadow = true;
        stepMesh.castShadow = true;
        meshGroup.add(stepMesh);

        const worldPos = new THREE.Vector3(
          startPos.x,
          startPos.y + ((i + 0.5) / totalSteps) * dy,
          startPos.z + ((i + 0.5) / totalSteps) * dz
        );

        const stepBox = new THREE.Box3();
        stepBox.setFromCenterAndSize(worldPos, new THREE.Vector3(stepWidth, 1.5, stepLength));

        steps.push({
          index: i,
          colorIndex: null,
          position: worldPos,
          box: stepBox,
          mesh: stepMesh,
          targetScaleY: 1.0,
          currentScaleY: 1.0
        });
      }
    } else {
      // Standard stairs
      // 1. Under-ramp foundation
      const foundationGeo = new THREE.BoxGeometry(width, 0.4, length);
      const foundationMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.5 });
      const foundation = new THREE.Mesh(foundationGeo, foundationMat);
      foundation.position.set(0, -0.2, 0);
      foundation.receiveShadow = true;
      foundation.castShadow = true;
      meshGroup.add(foundation);

      // 2. Left and Right Safety Guard Rails
      const railGeo = new THREE.BoxGeometry(0.25, 0.6, length);
      const leftRail = new THREE.Mesh(railGeo, this.bridgeRailMat);
      leftRail.position.set(-width / 2 + 0.12, 0.3, 0);
      leftRail.castShadow = true;
      meshGroup.add(leftRail);

      const rightRail = new THREE.Mesh(railGeo, this.bridgeRailMat);
      rightRail.position.set(width / 2 - 0.12, 0.3, 0);
      rightRail.castShadow = true;
      meshGroup.add(rightRail);

      // 3. Individual Steps
      const stepHeight = 0.16;
      for (let i = 0; i < totalSteps; i++) {
        const localZ = -length / 2 + (i + 0.5) * stepLength;
        const stepGeo = new THREE.BoxGeometry(stepWidth, stepHeight, stepLength * 0.9);
        const stepMesh = new THREE.Mesh(stepGeo, this.stepBaseMat);
        stepMesh.position.set(0, 0.08, localZ);
        stepMesh.receiveShadow = true;
        meshGroup.add(stepMesh);

        const worldPos = new THREE.Vector3(
          startPos.x,
          startPos.y + ((i + 0.5) / totalSteps) * dy,
          startPos.z + ((i + 0.5) / totalSteps) * dz
        );

        const stepBox = new THREE.Box3();
        stepBox.setFromCenterAndSize(worldPos, new THREE.Vector3(stepWidth, 1.5, stepLength));

        steps.push({
          index: i,
          colorIndex: null,
          position: worldPos,
          box: stepBox,
          mesh: stepMesh,
          targetScaleY: 1.0,
          currentScaleY: 1.0
        });
      }
    }

    // 4. Archway Gate at top of the bridge
    const gateGroup = new THREE.Group();
    gateGroup.position.set(endPos.x, endPos.y, endPos.z);

    const pillarGeo = new THREE.BoxGeometry(0.5, 3.2, 0.5);
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.3 });

    const gateLeft = new THREE.Mesh(pillarGeo, gateMat);
    gateLeft.position.set(-width / 2, 1.6, 0);
    const gateRight = new THREE.Mesh(pillarGeo, gateMat);
    gateRight.position.set(width / 2, 1.6, 0);

    const gateTopGeo = new THREE.BoxGeometry(width + 0.6, 0.5, 0.6);
    const gateTop = new THREE.Mesh(gateTopGeo, gateMat);
    gateTop.position.set(0, 3.2, 0);

    // Gate banner / badge that turns to the winner's color
    const bannerGeo = new THREE.BoxGeometry(width - 0.4, 0.8, 0.1);
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 2.5, 0);
    banner.name = 'banner';

    // Interactive swinging gate doors
    const doorWidth = (width - 0.5) / 2;
    const doorGeo = new THREE.BoxGeometry(doorWidth, 1.3, 0.08);
    doorGeo.translate(doorWidth / 2, 0, 0); // pivot at hinge side
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xe0e6ed, roughness: 0.3 });

    const leftHinge = new THREE.Group();
    leftHinge.name = 'leftHinge';
    leftHinge.position.set(-width / 2 + 0.25, 1.1, 0);
    const leftDoor = new THREE.Mesh(doorGeo, doorMat.clone());
    leftDoor.name = 'doorMesh';
    leftDoor.castShadow = true;
    leftHinge.add(leftDoor);

    const rightHinge = new THREE.Group();
    rightHinge.name = 'rightHinge';
    rightHinge.position.set(width / 2 - 0.25, 1.1, 0);
    const rightDoor = new THREE.Mesh(doorGeo, doorMat.clone());
    rightDoor.name = 'doorMesh';
    rightDoor.rotation.y = Math.PI; // point towards center
    rightDoor.castShadow = true;
    rightHinge.add(rightDoor);

    gateGroup.add(gateLeft, gateRight, gateTop, banner, leftHinge, rightHinge);
    this.scene.add(gateGroup);
    this.scene.add(meshGroup);

    return {
      id,
      type,
      fromPlatformId,
      toPlatformId,
      startPos,
      endPos,
      width,
      length,
      heightDiff: dy,
      angle,
      direction: new THREE.Vector3(dx, dy, dz).normalize(),
      steps,
      totalSteps,
      completedBy: null,
      gateMesh: gateGroup,
      gateOpen: false,
      meshGroup
    };
  }

  private createFinishPodium(center: THREE.Vector3, width: number, length: number, height: number): PlatformData {
    const group = new THREE.Group();

    // Top platform deck
    const deckGeo = new THREE.BoxGeometry(width, 0.4, length);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xfff9c4, roughness: 0.2 }); // soft celebratory gold/ivory
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.receiveShadow = true;
    group.add(deck);

    // Decorative perimeter gold trim
    const goldTrimGeo = new THREE.BoxGeometry(width + 0.8, 0.3, length + 0.8);
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.5, roughness: 0.2 });
    const goldTrim = new THREE.Mesh(goldTrimGeo, goldTrimMat);
    goldTrim.position.set(0, -0.2, 0);
    group.add(goldTrim);

    // Lower platform body
    const bodyGeo = new THREE.BoxGeometry(width - 0.4, height, length - 0.4);
    const body = new THREE.Mesh(bodyGeo, this.platformSideMat);
    body.position.set(0, -height / 2 - 0.2, 0);
    body.castShadow = true;
    group.add(body);

    // 1st, 2nd, 3rd Podium Blocks
    const p1Geo = new THREE.CylinderGeometry(1.6, 1.8, 1.6, 24);
    const p1Mat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.2 }); // Gold
    const p1Mesh = new THREE.Mesh(p1Geo, p1Mat);
    p1Mesh.position.set(0, 0.8, 2);
    p1Mesh.castShadow = true;
    group.add(p1Mesh);

    const p2Geo = new THREE.CylinderGeometry(1.4, 1.6, 1.1, 24);
    const p2Mat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.6, roughness: 0.3 }); // Silver
    const p2Mesh = new THREE.Mesh(p2Geo, p2Mat);
    p2Mesh.position.set(-3.2, 0.55, 2);
    p2Mesh.castShadow = true;
    group.add(p2Mesh);

    const p3Geo = new THREE.CylinderGeometry(1.3, 1.5, 0.7, 24);
    const p3Mat = new THREE.MeshStandardMaterial({ color: 0xcd7f32, metalness: 0.5, roughness: 0.4 }); // Bronze
    const p3Mesh = new THREE.Mesh(p3Geo, p3Mat);
    p3Mesh.position.set(3.2, 0.35, 2);
    p3Mesh.castShadow = true;
    group.add(p3Mesh);

    // Grand Finish Arch
    const archMat = new THREE.MeshStandardMaterial({ color: 0xffca28, metalness: 0.6, roughness: 0.2 });
    const archPillarGeo = new THREE.CylinderGeometry(0.4, 0.4, 4.5, 16);
    const archL = new THREE.Mesh(archPillarGeo, archMat);
    archL.position.set(-4.5, 2.25, -6);
    const archR = new THREE.Mesh(archPillarGeo, archMat);
    archR.position.set(4.5, 2.25, -6);
    const archTopGeo = new THREE.BoxGeometry(9.6, 0.8, 0.8);
    const archTop = new THREE.Mesh(archTopGeo, archMat);
    archTop.position.set(0, 4.5, -6);
    group.add(archL, archR, archTop);

    // Checkered finish banner
    const bannerGeo = new THREE.PlaneGeometry(8, 1.2);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#222222';
    for (let x = 0; x < 256; x += 32) {
      for (let y = 0; y < 64; y += 32) {
        if ((x / 32 + y / 32) % 2 === 0) {
          ctx.fillRect(x, y, 32, 32);
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    const bannerMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 3.6, -6);
    group.add(banner);

    group.position.copy(center);
    this.scene.add(group);

    return {
      id: 3,
      center,
      width,
      length,
      height,
      mesh: group,
      gridMinX: center.x - width / 2 + 2,
      gridMaxX: center.x + width / 2 - 2,
      gridMinZ: center.z - length / 2 + 2,
      gridMaxZ: center.z + length / 2 - 2,
      colorActive: [false, false, false, false]
    };
  }

  private spawnBricksForPlatform(platform: PlatformData, count: number) {
    const cols = 8;
    const rows = Math.floor(count / cols);
    const brickW = 0.8;
    const brickH = 0.25;
    const brickD = 0.55;
    const brickGeo = new THREE.BoxGeometry(brickW, brickH, brickD);

    const minX = platform.gridMinX;
    const maxX = platform.gridMaxX;
    const minZ = platform.gridMinZ;
    const maxZ = platform.gridMaxZ;

    const xStep = (maxX - minX) / (cols - 1);
    const zStep = (maxZ - minZ) / (rows - 1);

    let id = this.bricks.length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Distribute 4 colors evenly
        const colorIdx = (r * cols + c) % 4;
        const mesh = new THREE.Mesh(brickGeo, this.brickColorMats[colorIdx]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const posX = minX + c * xStep + (Math.random() - 0.5) * 0.3;
        const posZ = minZ + r * zStep + (Math.random() - 0.5) * 0.3;
        const posY = platform.center.y + 0.125 + 0.1; // resting on platform deck

        mesh.position.set(posX, posY, posZ);
        this.scene.add(mesh);

        const isActive = platform.colorActive[colorIdx];
        mesh.visible = isActive;
        if (!isActive) {
          mesh.scale.set(0, 0, 0);
        }

        this.bricks.push({
          id: id++,
          platformId: platform.id,
          colorIndex: colorIdx,
          mesh,
          position: new THREE.Vector3(posX, posY, posZ),
          targetY: posY,
          active: isActive,
          respawnTime: 0,
          isNeutral: false,
          spawnScale: isActive ? 1 : 0
        });
      }
    }
  }

  // Activate color on platform when a player reaches it
  public activateColorOnPlatform(platformId: number, colorIndex: number) {
    const plat = this.platforms.find(p => p.id === platformId);
    if (!plat || plat.colorActive[colorIndex]) return;

    plat.colorActive[colorIndex] = true;
    for (const b of this.bricks) {
      if (b.platformId === platformId && b.colorIndex === colorIndex && !b.active) {
        b.active = true;
        b.mesh.visible = true;
        b.spawnScale = 0;
        b.mesh.scale.set(0, 0, 0);
      }
    }
  }

  // Spawn scattered neutral grey bricks when a character is knocked down
  public scatterNeutralBricks(platformId: number, origin: THREE.Vector3, count: number) {
    const plat = this.platforms.find(p => p.id === platformId);
    if (!plat) return;

    const brickW = 0.8;
    const brickH = 0.25;
    const brickD = 0.55;
    const brickGeo = new THREE.BoxGeometry(brickW, brickH, brickD);

    const scatterCount = Math.min(count, 18); // limit scatter count for clean visual
    for (let i = 0; i < scatterCount; i++) {
      const mesh = new THREE.Mesh(brickGeo, this.neutralMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.copy(origin);
      mesh.position.y += 0.8 + Math.random() * 0.5;
      this.scene.add(mesh);

      const angle = (i / scatterCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 3.5 + Math.random() * 4.5;
      const vel = new THREE.Vector3(Math.cos(angle) * speed, 5 + Math.random() * 3, Math.sin(angle) * speed);

      this.neutralBricks.push({
        id: 10000 + this.neutralBricks.length,
        platformId,
        colorIndex: -1,
        mesh,
        position: mesh.position,
        targetY: plat.center.y + 0.125 + 0.1,
        active: true,
        respawnTime: 0,
        isNeutral: true,
        velocity: vel,
        angularVelocity: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        ),
        spawnScale: 1
      });
    }
  }

  // Paint / place a step on a bridge
  public setStepColor(bridge: BridgeData, stepIndex: number, colorIndex: number) {
    const step = bridge.steps[stepIndex];
    if (!step) return;

    step.colorIndex = colorIndex;
    step.mesh.material = this.stepColorMats[colorIndex];

    // Trigger step pop animation
    step.currentScaleY = 1.8;
    step.mesh.scale.set(1.05, 1.8, 1.05);

    // Check if bridge is now fully completed by this color
    let allCompleted = true;
    for (const s of bridge.steps) {
      if (s.colorIndex !== colorIndex) {
        allCompleted = false;
        break;
      }
    }

    if (allCompleted) {
      bridge.completedBy = colorIndex;
      bridge.gateOpen = true;
      sounds.playGateOpen();

      // Colorize the gate banner
      const banner = bridge.gateMesh.getObjectByName('banner') as THREE.Mesh | undefined;
      if (banner) {
        banner.material = this.stepColorMats[colorIndex];
      }

      // Colorize the swinging gate doors
      bridge.gateMesh.traverse((child) => {
        if (child.name === 'doorMesh') {
          (child as THREE.Mesh).material = this.stepColorMats[colorIndex];
        }
      });
    }
  }

  public update(dt: number) {
    // 1. Respawn regular colored bricks
    for (const brick of this.bricks) {
      if (!brick.active) {
        brick.respawnTime -= dt;
        if (brick.respawnTime <= 0) {
          const plat = this.platforms.find(p => p.id === brick.platformId);
          if (plat && plat.colorActive[brick.colorIndex]) {
            brick.active = true;
            brick.mesh.visible = true;
            brick.spawnScale = 0;
            brick.mesh.scale.set(0, 0, 0);
          }
        }
      } else {
        // Pop-in scale animation
        if (brick.spawnScale < 1) {
          brick.spawnScale = Math.min(brick.spawnScale + dt * 4, 1);
          const s = Math.sin((brick.spawnScale * Math.PI) / 2) * 1.0;
          brick.mesh.scale.set(s, s, s);
        }
      }
    }

    // 2. Physics & animation for neutral scattered bricks
    for (let i = this.neutralBricks.length - 1; i >= 0; i--) {
      const nbr = this.neutralBricks[i];
      if (nbr.velocity) {
        nbr.velocity.y -= 18 * dt; // gravity
        nbr.mesh.position.addScaledVector(nbr.velocity, dt);

        if (nbr.angularVelocity) {
          nbr.mesh.rotation.x += nbr.angularVelocity.x * dt;
          nbr.mesh.rotation.y += nbr.angularVelocity.y * dt;
          nbr.mesh.rotation.z += nbr.angularVelocity.z * dt;
        }

        // Clamp to platform bounds
        const plat = this.platforms.find(p => p.id === nbr.platformId);
        if (plat) {
          nbr.mesh.position.x = THREE.MathUtils.clamp(nbr.mesh.position.x, plat.gridMinX, plat.gridMaxX);
          nbr.mesh.position.z = THREE.MathUtils.clamp(nbr.mesh.position.z, plat.gridMinZ, plat.gridMaxZ);

          // Bounce on ground
          if (nbr.mesh.position.y <= nbr.targetY) {
            nbr.mesh.position.y = nbr.targetY;
            if (Math.abs(nbr.velocity.y) > 1.5) {
              nbr.velocity.y = -nbr.velocity.y * 0.4;
              nbr.velocity.x *= 0.6;
              nbr.velocity.z *= 0.6;
            } else {
              nbr.velocity = undefined;
              nbr.angularVelocity = undefined;
              nbr.mesh.rotation.set(0, 0, 0);
            }
          }
        }
      }
    }

    // 3. Step pop animation settling back down
    for (const b of this.bridges) {
      for (const step of b.steps) {
        if (step.currentScaleY > 1.0) {
          step.currentScaleY = Math.max(step.currentScaleY - dt * 4, 1.0);
          step.mesh.scale.set(1.0, step.currentScaleY, 1.0);
        }
      }
    }

    // 4. Gate doors smooth swing opening animation
    for (const b of this.bridges) {
      const leftHinge = b.gateMesh.getObjectByName('leftHinge');
      const rightHinge = b.gateMesh.getObjectByName('rightHinge');
      if (leftHinge && rightHinge) {
        const targetAngle = b.gateOpen ? Math.PI * 0.48 : 0;
        leftHinge.rotation.y = THREE.MathUtils.lerp(leftHinge.rotation.y, targetAngle, dt * 8);
        rightHinge.rotation.y = THREE.MathUtils.lerp(rightHinge.rotation.y, -targetAngle, dt * 8);
      }
    }

    // 5. Update modifier gates
    this.gateManager.update(dt);
  }
}
