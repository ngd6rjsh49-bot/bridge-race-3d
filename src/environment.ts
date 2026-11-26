import * as THREE from 'three';

export class Environment {
  public scene: THREE.Scene;
  public sunLight!: THREE.DirectionalLight;
  public hemiLight!: THREE.HemisphereLight;
  private clouds: THREE.Group[] = [];
  private ocean!: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.setupLighting();
    this.setupSkyAndOcean();
    this.createClouds();
  }

  private setupLighting() {
    // Soft sunny hemisphere light
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x4fc3f7, 0.75);
    this.hemiLight.position.set(0, 50, 0);
    this.scene.add(this.hemiLight);

    // Directional sunlight casting smooth soft shadows
    this.sunLight = new THREE.DirectionalLight(0xfff8e7, 1.25);
    this.sunLight.position.set(35, 60, -25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;

    const d = 50;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Ambient fill light for vivid colors in shadows
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambientLight);
  }

  private setupSkyAndOcean() {
    // Sky background color
    this.scene.background = new THREE.Color(0x87ceeb); // Vibrant sunny sky blue
    this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.008);

    // Stylized ocean plane down below
    const oceanGeo = new THREE.PlaneGeometry(600, 600, 32, 32);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x00bcd4,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true
    });

    this.ocean = new THREE.Mesh(oceanGeo, oceanMat);
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.y = -35;
    this.ocean.receiveShadow = true;
    this.scene.add(this.ocean);
  }

  public setTheme(level: number) {
    const themeIndex = ((level - 1) % 4) + 1;
    let skyCol = 0x87ceeb;
    let oceanCol = 0x00bcd4;
    let hemiSky = 0xffffff;
    let hemiGround = 0x4fc3f7;

    if (themeIndex === 1) {
      // Azure Bay
      skyCol = 0x87ceeb;
      oceanCol = 0x00bcd4;
      hemiGround = 0x4fc3f7;
    } else if (themeIndex === 2) {
      // Sunset Lagoon
      skyCol = 0xff8a65;
      oceanCol = 0xf4511e;
      hemiSky = 0xfff3e0;
      hemiGround = 0xffab91;
    } else if (themeIndex === 3) {
      // Emerald Isle
      skyCol = 0x4dd0e1;
      oceanCol = 0x00897b;
      hemiSky = 0xe0f7fa;
      hemiGround = 0x80cbc4;
    } else if (themeIndex === 4) {
      // Neon Twilight
      skyCol = 0x5c6bc0;
      oceanCol = 0x283593;
      hemiSky = 0xede7f6;
      hemiGround = 0x9fa8da;
    }

    this.scene.background = new THREE.Color(skyCol);
    if (this.scene.fog) {
      this.scene.fog.color.setHex(skyCol);
    }
    if (this.ocean) {
      (this.ocean.material as THREE.MeshStandardMaterial).color.setHex(oceanCol);
    }
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGround);
  }

  private createClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true
    });

    // Spawn 16 procedural fluffy clouds drifting in the sky
    for (let i = 0; i < 16; i++) {
      const cloudGroup = new THREE.Group();
      const numPuffs = 4 + Math.floor(Math.random() * 4);

      for (let p = 0; p < numPuffs; p++) {
        const radius = 3 + Math.random() * 4;
        const puffGeo = new THREE.DodecahedronGeometry(radius, 1);
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(
          (p - numPuffs / 2) * 4 + (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 4
        );
        cloudGroup.add(puff);
      }

      const x = (Math.random() - 0.5) * 350;
      const y = 20 + Math.random() * 35;
      const z = (Math.random() - 0.5) * 350;
      cloudGroup.position.set(x, y, z);
      this.clouds.push(cloudGroup);
      this.scene.add(cloudGroup);
    }
  }

  public update(dt: number, playerPos: THREE.Vector3) {
    // Make sun light target follow player in X and Z so shadow map is always sharp
    this.sunLight.position.set(playerPos.x + 35, playerPos.y + 60, playerPos.z - 25);
    this.sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);

    // Drifting clouds
    for (const cloud of this.clouds) {
      cloud.position.x += dt * 1.5;
      if (cloud.position.x > 180) {
        cloud.position.x = -180;
      }
    }
  }
}
