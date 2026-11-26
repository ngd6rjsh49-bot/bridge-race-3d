import * as THREE from 'three';

export class FollowCamera {
  public camera: THREE.PerspectiveCamera;
  private currentLookAt: THREE.Vector3 = new THREE.Vector3();
  private baseHeight: number = 13;
  private baseDistance: number = 11.5;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 400);
    this.camera.position.set(0, 16, -14);
  }

  public update(dt: number, targetPos: THREE.Vector3, stackCount: number, isPodiumView: boolean = false) {
    if (isPodiumView) {
      // Cinematic podium framing
      const desiredPos = new THREE.Vector3(0, 22.0, 128.0);
      this.camera.position.lerp(desiredPos, Math.min(dt * 4.0, 1.0));

      const desiredLookAt = new THREE.Vector3(0, 20.0, 140.0);
      this.currentLookAt.lerp(desiredLookAt, Math.min(dt * 5.0, 1.0));
      this.camera.lookAt(this.currentLookAt);
      return;
    }

    // Dynamic zoom out as backpack stack grows
    const stackFactor = Math.min(stackCount / 18, 1.0);
    const targetHeight = this.baseHeight + stackFactor * 3.5;
    const targetDist = this.baseDistance + stackFactor * 3.0;

    // Camera sits behind player (in -Z relative to forward running direction +Z)
    const desiredPos = new THREE.Vector3(
      targetPos.x * 0.75, // slight horizontal centering
      targetPos.y + targetHeight,
      targetPos.z - targetDist
    );

    // Smooth lerp camera position
    const posLerp = Math.min(dt * 7.5, 1.0);
    this.camera.position.lerp(desiredPos, posLerp);

    // Look slightly ahead of player (along +Z) and slightly above feet
    const desiredLookAt = new THREE.Vector3(
      targetPos.x * 0.6,
      targetPos.y + 2.0 + stackFactor * 1.5,
      targetPos.z + 5.5
    );

    const lookLerp = Math.min(dt * 9.0, 1.0);
    this.currentLookAt.lerp(desiredLookAt, lookLerp);
    this.camera.lookAt(this.currentLookAt);
  }

  public onResize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public reset() {
    this.camera.position.set(0, 16, -14);
    this.currentLookAt.set(0, 2, 0);
  }
}
