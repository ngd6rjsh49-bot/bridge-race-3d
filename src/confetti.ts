import * as THREE from 'three';

interface ConfettiParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  rotVelocity: THREE.Vector3;
  life: number;
}

export class ConfettiSystem {
  private scene: THREE.Scene;
  private particles: ConfettiParticle[] = [];
  private group: THREE.Group;
  public isActive: boolean = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
  }

  public burst(origin: THREE.Vector3, count: number = 180) {
    this.isActive = true;
    const colors = [0x2196f3, 0xf44336, 0x4caf50, 0xffb300, 0xe91e63, 0x9c27b0, 0x00e676, 0xffeb3b];
    const geo = new THREE.PlaneGeometry(0.22, 0.35);

    for (let i = 0; i < count; i++) {
      const col = colors[Math.floor(Math.random() * colors.length)];
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      mesh.position.x += (Math.random() - 0.5) * 4;
      mesh.position.z += (Math.random() - 0.5) * 4;
      mesh.position.y += 1.5 + Math.random() * 2;

      this.group.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 8;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        10 + Math.random() * 9,
        Math.sin(angle) * speed
      );

      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
      );

      this.particles.push({
        mesh,
        velocity: vel,
        rotVelocity: rotVel,
        life: 4.5 + Math.random() * 2.0
      });
    }
  }

  public update(dt: number) {
    if (!this.isActive) return;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;

      // Gravity and air drag
      p.velocity.y -= 10 * dt;
      p.velocity.x *= 0.98;
      p.velocity.z *= 0.98;

      p.mesh.position.addScaledVector(p.velocity, dt);

      // Tumbling flutter
      p.mesh.rotation.x += p.rotVelocity.x * dt;
      p.mesh.rotation.y += p.rotVelocity.y * dt;
      p.mesh.rotation.z += p.rotVelocity.z * dt;

      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.particles.splice(i, 1);
      }
    }

    if (this.particles.length === 0) {
      this.isActive = false;
    }
  }

  public clear() {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
    }
    this.particles = [];
    this.isActive = false;
  }
}
