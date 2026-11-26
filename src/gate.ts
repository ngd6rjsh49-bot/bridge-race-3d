import * as THREE from 'three';
import { ModifierGate } from './types';
import { sounds } from './audio';

export class ModifierGateManager {
  private scene: THREE.Scene;
  public gates: ModifierGate[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public clear() {
    for (const g of this.gates) {
      this.scene.remove(g.mesh);
    }
    this.gates = [];
  }

  public spawnGate(id: number, platformId: number, position: THREE.Vector3, value: number, width: number = 3.6): ModifierGate {
    const group = new THREE.Group();
    group.position.copy(position);

    const isPositive = value > 0;
    const postColor = isPositive ? 0x00e676 : 0xf44336; // green vs red
    const bannerColor = isPositive ? '#00e676' : '#f44336';
    const textStr = (value > 0 ? `+${value}` : `${value}`);

    // 1. Left and Right Vertical Posts (with caps like in the user's photo)
    const postMat = new THREE.MeshStandardMaterial({
      color: postColor,
      roughness: 0.3,
      metalness: 0.2
    });

    const postGeo = new THREE.BoxGeometry(0.28, 2.4, 0.28);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-width / 2, 1.2, 0);
    leftPost.castShadow = true;

    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(width / 2, 1.2, 0);
    rightPost.castShadow = true;

    // Post top caps
    const capGeo = new THREE.BoxGeometry(0.36, 0.15, 0.36);
    const leftCap = new THREE.Mesh(capGeo, postMat);
    leftCap.position.set(-width / 2, 2.45, 0);
    const rightCap = new THREE.Mesh(capGeo, postMat);
    rightCap.position.set(width / 2, 2.45, 0);

    group.add(leftPost, rightPost, leftCap, rightCap);

    // 2. Procedural Canvas Texture for the glowing banner with bold text
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Translucent gradient backdrop with subtle noise/dots like in photo
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    if (isPositive) {
      gradient.addColorStop(0, 'rgba(0, 230, 118, 0.22)');
      gradient.addColorStop(0.5, 'rgba(0, 230, 118, 0.38)');
      gradient.addColorStop(1, 'rgba(0, 230, 118, 0.58)');
    } else {
      gradient.addColorStop(0, 'rgba(255, 100, 100, 0.25)');
      gradient.addColorStop(0.5, 'rgba(255, 80, 80, 0.42)');
      gradient.addColorStop(1, 'rgba(255, 60, 60, 0.65)');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle light speckles on glass
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    for (let i = 0; i < 20; i++) {
      const rx = (i * 37) % 512;
      const ry = (i * 23) % 256;
      ctx.beginPath();
      ctx.arc(rx, ry, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top border line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(512, 4);
    ctx.stroke();

    // Bold stylized text with black stroke and white fill
    ctx.font = '900 130px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Black drop shadow stroke
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 24;
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 2;
    ctx.strokeText(textStr, 256, 134);

    // Crisp white text fill
    ctx.fillStyle = '#ffffff';
    ctx.fillText(textStr, 256, 134);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const bannerGeo = new THREE.PlaneGeometry(width - 0.2, 2.1);
    const bannerMat = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      roughness: 0.2,
      metalness: 0.1
    });

    const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
    bannerMesh.position.set(0, 1.25, 0);
    bannerMesh.rotation.y = Math.PI; // Face towards camera so text is readable
    group.add(bannerMesh);

    this.scene.add(group);

    const gate: ModifierGate = {
      id,
      platformId,
      value,
      position,
      width,
      mesh: group,
      cooldownTimer: 0,
      bannerMesh,
      active: true
    };

    this.gates.push(gate);
    return gate;
  }

  public update(dt: number) {
    for (const g of this.gates) {
      if (g.cooldownTimer > 0) {
        g.cooldownTimer -= dt;
        (g.bannerMesh.material as THREE.MeshStandardMaterial).opacity = 0.35;
        if (g.cooldownTimer <= 0) {
          g.active = true;
          (g.bannerMesh.material as THREE.MeshStandardMaterial).opacity = 0.92;
        }
      }
    }
  }
}
