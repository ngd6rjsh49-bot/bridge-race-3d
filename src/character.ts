import * as THREE from 'three';
import { PLAYER_COLORS, PlayerColorConfig } from './types';

export class Character3D {
  public id: number; // 0 = Player, 1 = Bot1, 2 = Bot2, 3 = Bot3
  public colorConfig: PlayerColorConfig;
  public group: THREE.Group;
  public bodyMeshGroup: THREE.Group;

  // Limbs for animation
  private head!: THREE.Mesh;
  private torso!: THREE.Mesh;
  private leftArmPivot!: THREE.Group;
  private rightArmPivot!: THREE.Group;
  private leftLegPivot!: THREE.Group;
  private rightLegPivot!: THREE.Group;

  // Backpack stack system
  public stackGroup: THREE.Group;
  public stackMeshes: THREE.Mesh[] = [];
  public brickCount: number = 0;
  private stackSwayAngle: number = 0;
  private stackSwayVel: number = 0;
  private stackLeanAngle: number = 0;
  private stackLeanVel: number = 0;

  // Stun visual
  private stunGroup: THREE.Group;
  private stunStars: THREE.Mesh[] = [];
  public isStunned: boolean = false;
  public stunTimer: number = 0;

  // Crown visual
  public crownGroup: THREE.Group;
  public isLeader: boolean = false;

  // Procedural animation state
  public isMoving: boolean = false;
  public moveSpeed: number = 0;
  private animTimer: number = 0;
  public isDancing: boolean = false;
  public isFalling: boolean = false;
  public isClimbingLadder: boolean = false;

  // Velocity tracking for secondary motion
  private lastPos: THREE.Vector3 = new THREE.Vector3();
  private velocity: THREE.Vector3 = new THREE.Vector3();
  private lastRotationY: number = 0;

  constructor(id: number) {
    this.id = id;
    this.colorConfig = PLAYER_COLORS[id % PLAYER_COLORS.length];
    this.group = new THREE.Group();
    this.bodyMeshGroup = new THREE.Group();
    this.group.add(this.bodyMeshGroup);

    this.stackGroup = new THREE.Group();
    this.group.add(this.stackGroup);

    this.stunGroup = new THREE.Group();
    this.group.add(this.stunGroup);

    this.crownGroup = new THREE.Group();
    this.group.add(this.crownGroup);

    this.buildBody();
    this.buildStunStars();
    this.buildCrown();
  }

  private buildBody() {
    // Primary material (player color)
    const colorMat = new THREE.MeshStandardMaterial({
      color: this.colorConfig.primary,
      roughness: 0.35,
      metalness: 0.1
    });

    // Darker accent material (joints/details)
    const accentMat = new THREE.MeshStandardMaterial({
      color: this.colorConfig.dark,
      roughness: 0.4,
      metalness: 0.1
    });

    // Skin/face tone for friendly cute mannequin
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xffe0bd,
      roughness: 0.5,
      metalness: 0.05
    });

    // 1. Torso
    const torsoGeo = new THREE.CylinderGeometry(0.38, 0.32, 0.9, 16);
    this.torso = new THREE.Mesh(torsoGeo, colorMat);
    this.torso.position.y = 1.05;
    this.torso.castShadow = true;
    this.torso.receiveShadow = true;
    this.bodyMeshGroup.add(this.torso);

    // Torso collar / belt
    const beltGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.15, 16);
    const belt = new THREE.Mesh(beltGeo, accentMat);
    belt.position.y = 0.65;
    this.bodyMeshGroup.add(belt);

    // 2. Head
    const headGeo = new THREE.SphereGeometry(0.38, 20, 20);
    this.head = new THREE.Mesh(headGeo, skinMat);
    this.head.position.y = 1.75;
    this.head.castShadow = true;
    this.bodyMeshGroup.add(this.head);

    // Cute cap / helmet in player color
    const capGeo = new THREE.SphereGeometry(0.39, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const cap = new THREE.Mesh(capGeo, colorMat);
    cap.position.y = 1.76;
    this.bodyMeshGroup.add(cap);

    // Stylized cartoon eyes
    const eyeWhiteGeo = new THREE.SphereGeometry(0.08, 12, 12);
    const eyePupilGeo = new THREE.SphereGeometry(0.045, 12, 12);
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    const leftEye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
    leftEye.position.set(-0.14, 1.75, 0.33);
    const leftPupil = new THREE.Mesh(eyePupilGeo, eyePupilMat);
    leftPupil.position.set(-0.14, 1.75, 0.39);
    this.bodyMeshGroup.add(leftEye);
    this.bodyMeshGroup.add(leftPupil);

    const rightEye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
    rightEye.position.set(0.14, 1.75, 0.33);
    const rightPupil = new THREE.Mesh(eyePupilGeo, eyePupilMat);
    rightPupil.position.set(0.14, 1.75, 0.39);
    this.bodyMeshGroup.add(rightEye);
    this.bodyMeshGroup.add(rightPupil);

    // 3. Arms (Pivots at shoulder height)
    const armGeo = new THREE.CylinderGeometry(0.12, 0.1, 0.65, 12);
    armGeo.translate(0, -0.28, 0);

    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.46, 1.35, 0);
    const leftArm = new THREE.Mesh(armGeo, colorMat);
    leftArm.castShadow = true;
    this.leftArmPivot.add(leftArm);
    this.bodyMeshGroup.add(this.leftArmPivot);

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.46, 1.35, 0);
    const rightArm = new THREE.Mesh(armGeo, colorMat);
    rightArm.castShadow = true;
    this.rightArmPivot.add(rightArm);
    this.bodyMeshGroup.add(this.rightArmPivot);

    // 4. Legs (Pivots at hip height)
    const legGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.65, 12);
    legGeo.translate(0, -0.3, 0);

    const shoeGeo = new THREE.BoxGeometry(0.18, 0.14, 0.3);
    shoeGeo.translate(0, -0.6, 0.06);

    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.2, 0.65, 0);
    const leftLeg = new THREE.Mesh(legGeo, accentMat);
    const leftShoe = new THREE.Mesh(shoeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    leftLeg.castShadow = true;
    this.leftLegPivot.add(leftLeg);
    this.leftLegPivot.add(leftShoe);
    this.bodyMeshGroup.add(this.leftLegPivot);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.2, 0.65, 0);
    const rightLeg = new THREE.Mesh(legGeo, accentMat);
    const rightShoe = new THREE.Mesh(shoeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    rightLeg.castShadow = true;
    this.rightLegPivot.add(rightLeg);
    this.rightLegPivot.add(rightShoe);
    this.bodyMeshGroup.add(this.rightLegPivot);
  }

  private buildStunStars() {
    this.stunGroup.position.set(0, 2.3, 0);
    this.stunGroup.visible = false;

    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    const starGeo = new THREE.OctahedronGeometry(0.14, 0);

    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(starGeo, starMat);
      this.stunStars.push(star);
      this.stunGroup.add(star);
    }
  }

  private buildCrown() {
    this.crownGroup.position.set(0, 2.4, 0);
    this.crownGroup.visible = false;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.85,
      roughness: 0.2
    });

    // Crown base ring
    const baseGeo = new THREE.CylinderGeometry(0.3, 0.25, 0.1, 16);
    const base = new THREE.Mesh(baseGeo, goldMat);
    this.crownGroup.add(base);

    // 5 crown spikes
    const spikeGeo = new THREE.ConeGeometry(0.08, 0.22, 5);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(Math.cos(angle) * 0.25, 0.12, Math.sin(angle) * 0.25);
      this.crownGroup.add(spike);
    }
  }

  // Set the number of bricks visually stacked on the backpack
  public setBrickCount(count: number) {
    if (count === this.brickCount) return;
    this.brickCount = count;

    // Remove excess meshes
    while (this.stackMeshes.length > count) {
      const mesh = this.stackMeshes.pop()!;
      this.stackGroup.remove(mesh);
      mesh.geometry.dispose();
    }

    // Add new meshes if needed
    const brickMat = new THREE.MeshStandardMaterial({
      color: this.colorConfig.primary,
      roughness: 0.3,
      metalness: 0.1
    });

    const brickH = 0.22;
    const brickW = 0.72;
    const brickD = 0.44;

    while (this.stackMeshes.length < count) {
      const idx = this.stackMeshes.length;
      const brickGeo = new THREE.BoxGeometry(brickW, brickH, brickD);
      const mesh = new THREE.Mesh(brickGeo, brickMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Base position behind character's back (z = -0.32)
      mesh.position.set(0, 0.7 + idx * (brickH + 0.02), -0.32);
      this.stackGroup.add(mesh);
      this.stackMeshes.push(mesh);
    }
  }

  public update(dt: number) {
    this.animTimer += dt;

    // Track linear and angular velocity
    this.velocity.subVectors(this.group.position, this.lastPos).divideScalar(Math.max(dt, 0.001));
    this.lastPos.copy(this.group.position);
    this.moveSpeed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
    this.isMoving = this.moveSpeed > 0.3;

    const currentRotY = this.group.rotation.y;
    let turnDelta = currentRotY - this.lastRotationY;
    if (turnDelta > Math.PI) turnDelta -= Math.PI * 2;
    if (turnDelta < -Math.PI) turnDelta += Math.PI * 2;
    this.lastRotationY = currentRotY;

    // Stun status handling
    if (this.isStunned) {
      this.stunTimer -= dt;
      this.stunGroup.visible = true;

      // Rotate stars in circle above head
      for (let i = 0; i < this.stunStars.length; i++) {
        const angle = this.animTimer * 5 + (i * Math.PI * 2) / 3;
        this.stunStars[i].position.set(Math.cos(angle) * 0.45, Math.sin(this.animTimer * 6 + i) * 0.08, Math.sin(angle) * 0.45);
        this.stunStars[i].rotation.y += dt * 4;
      }

      // Knockdown pose: fallen backwards
      this.bodyMeshGroup.rotation.x = THREE.MathUtils.lerp(this.bodyMeshGroup.rotation.x, -Math.PI / 2.2, dt * 10);
      this.bodyMeshGroup.position.y = THREE.MathUtils.lerp(this.bodyMeshGroup.position.y, 0.25, dt * 10);
      this.leftArmPivot.rotation.x = 0.8;
      this.rightArmPivot.rotation.x = 0.8;
      this.leftLegPivot.rotation.x = 0.4;
      this.rightLegPivot.rotation.x = 0.4;

      if (this.stunTimer <= 0) {
        this.isStunned = false;
        this.stunGroup.visible = false;
      }
      return;
    }

    // Normal upright orientation
    this.bodyMeshGroup.rotation.x = THREE.MathUtils.lerp(this.bodyMeshGroup.rotation.x, 0, dt * 12);
    this.bodyMeshGroup.position.y = THREE.MathUtils.lerp(this.bodyMeshGroup.position.y, 0, dt * 12);

    // Crown animation (floating & bobbing)
    if (this.isLeader) {
      this.crownGroup.visible = true;
      this.crownGroup.position.y = 2.35 + Math.sin(this.animTimer * 4) * 0.08;
      this.crownGroup.rotation.y += dt * 2.5;
    } else {
      this.crownGroup.visible = false;
    }

    // Victory celebration dance
    if (this.isDancing) {
      const hop = Math.abs(Math.sin(this.animTimer * 8)) * 0.35;
      this.bodyMeshGroup.position.y = hop;
      this.leftArmPivot.rotation.x = -Math.PI * 0.85 + Math.sin(this.animTimer * 10) * 0.3;
      this.rightArmPivot.rotation.x = -Math.PI * 0.85 - Math.sin(this.animTimer * 10) * 0.3;
      this.leftLegPivot.rotation.x = Math.sin(this.animTimer * 8) * 0.3;
      this.rightLegPivot.rotation.x = -Math.sin(this.animTimer * 8) * 0.3;
      this.group.rotation.y += dt * 3;
      return;
    }

    // Ladder climbing animation
    if (this.isClimbingLadder) {
      const climbFreq = Math.min(this.moveSpeed * 2.0, 16);
      const cycle = this.animTimer * Math.max(climbFreq, 6);

      // Reaching up on ladder rungs with arms
      this.leftArmPivot.rotation.x = -Math.PI * 0.72 + Math.sin(cycle) * 0.45;
      this.rightArmPivot.rotation.x = -Math.PI * 0.72 - Math.sin(cycle) * 0.45;

      // Climbing steps with legs
      this.leftLegPivot.rotation.x = Math.sin(cycle) * 0.55;
      this.rightLegPivot.rotation.x = -Math.sin(cycle) * 0.55;

      this.bodyMeshGroup.rotation.x = 0.05; // upright against ladder
      this.torso.position.y = 1.05 + Math.abs(Math.sin(cycle)) * 0.06;
      this.head.position.y = 1.75 + Math.abs(Math.sin(cycle)) * 0.06;

      this.updateStackSway(dt, turnDelta);
      return;
    }

    // Running animation
    if (this.isMoving) {
      const runFreq = Math.min(this.moveSpeed * 1.5, 14);
      const cycle = this.animTimer * runFreq;

      // Legs swing back & forth
      this.leftLegPivot.rotation.x = Math.sin(cycle) * 0.75;
      this.rightLegPivot.rotation.x = -Math.sin(cycle) * 0.75;

      // Arms swing opposite to legs
      this.leftArmPivot.rotation.x = -Math.sin(cycle) * 0.65;
      this.rightArmPivot.rotation.x = Math.sin(cycle) * 0.65;

      // Torso bobbing and slight forward lean
      this.torso.position.y = 1.05 + Math.abs(Math.sin(cycle * 2)) * 0.08;
      this.head.position.y = 1.75 + Math.abs(Math.sin(cycle * 2)) * 0.08;
      this.bodyMeshGroup.rotation.x = 0.12; // Slight forward lean into run
    } else {
      // Idle breathing
      const breath = Math.sin(this.animTimer * 2.5) * 0.03;
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, dt * 10);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, dt * 10);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0, dt * 10);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 0, dt * 10);
      this.torso.position.y = 1.05 + breath;
      this.head.position.y = 1.75 + breath;
      this.bodyMeshGroup.rotation.x = THREE.MathUtils.lerp(this.bodyMeshGroup.rotation.x, 0, dt * 10);
    }

    // Dynamic backpack stack sway & secondary motion!
    this.updateStackSway(dt, turnDelta);
  }

  private updateStackSway(dt: number, turnDelta: number) {
    if (this.brickCount === 0) {
      this.stackSwayAngle = 0;
      this.stackLeanAngle = 0;
      return;
    }

    // Turn force induces lateral sway
    const targetSway = -turnDelta * 2.8;
    const swaySpring = 60;
    const swayDamping = 8;
    const swayAccel = (targetSway - this.stackSwayAngle) * swaySpring - this.stackSwayVel * swayDamping;
    this.stackSwayVel += swayAccel * dt;
    this.stackSwayAngle += this.stackSwayVel * dt;

    // Forward/backward run lean
    const targetLean = this.isMoving ? 0.14 : 0;
    const leanSpring = 50;
    const leanDamping = 8;
    const leanAccel = (targetLean - this.stackLeanAngle) * leanSpring - this.stackLeanVel * leanDamping;
    this.stackLeanVel += leanAccel * dt;
    this.stackLeanAngle += this.stackLeanVel * dt;

    // Apply incremental bending to stack meshes from bottom to top
    const brickH = 0.22;
    for (let i = 0; i < this.stackMeshes.length; i++) {
      const mesh = this.stackMeshes[i];
      const factor = (i + 1) / Math.max(this.stackMeshes.length, 1);
      const curve = Math.pow(factor, 1.3);

      mesh.position.x = this.stackSwayAngle * curve * 0.45;
      mesh.position.z = -0.32 + this.stackLeanAngle * curve * 0.35;
      mesh.position.y = 0.7 + i * (brickH + 0.02);

      mesh.rotation.z = -this.stackSwayAngle * curve * 0.6;
      mesh.rotation.x = this.stackLeanAngle * curve * 0.5;
    }
  }

  public knockDown(duration: number = 1.2) {
    this.isStunned = true;
    this.stunTimer = duration;
    this.isMoving = false;
  }
}
