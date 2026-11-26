import * as THREE from 'three';

export interface PlayerColorConfig {
  name: string;
  primary: number;
  secondary: number;
  light: number;
  dark: number;
  css: string;
}

export const PLAYER_COLORS: PlayerColorConfig[] = [
  {
    name: 'Blue',
    primary: 0x2196f3,
    secondary: 0x1976d2,
    light: 0x64b5f6,
    dark: 0x0d47a1,
    css: '#2196f3'
  },
  {
    name: 'Red',
    primary: 0xf44336,
    secondary: 0xd32f2f,
    light: 0xe57373,
    dark: 0xb71c1c,
    css: '#f44336'
  },
  {
    name: 'Green',
    primary: 0x4caf50,
    secondary: 0x388e3c,
    light: 0x81c784,
    dark: 0x1b5e20,
    css: '#4caf50'
  },
  {
    name: 'Yellow',
    primary: 0xffb300,
    secondary: 0xff8f00,
    light: 0xffd54f,
    dark: 0xff6f00,
    css: '#ffb300'
  }
];

export const NEUTRAL_COLOR: PlayerColorConfig = {
  name: 'Grey',
  primary: 0x90a4ae,
  secondary: 0x78909c,
  light: 0xb0bec5,
  dark: 0x546e7a,
  css: '#90a4ae'
};

export interface PlatformData {
  id: number;
  center: THREE.Vector3;
  width: number;
  length: number;
  height: number;
  mesh: THREE.Group;
  gridMinX: number;
  gridMaxX: number;
  gridMinZ: number;
  gridMaxZ: number;
  colorActive: boolean[]; // whether bricks of color index [0..3] are allowed to spawn
}

export interface BridgeStep {
  index: number;
  colorIndex: number | null; // null = empty, 0..3 = player color
  position: THREE.Vector3;
  box: THREE.Box3;
  mesh: THREE.Mesh;
  targetScaleY: number;
  currentScaleY: number;
}

export type BridgeType = 'STAIRS' | 'LADDER';

export interface BridgeData {
  id: number;
  type: BridgeType;
  fromPlatformId: number;
  toPlatformId: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  width: number;
  length: number;
  heightDiff: number;
  angle: number; // ramp incline angle in radians
  direction: THREE.Vector3;
  steps: BridgeStep[];
  totalSteps: number;
  completedBy: number | null;
  gateMesh: THREE.Group;
  gateOpen: boolean;
  meshGroup: THREE.Group;
}

export interface BrickItem {
  id: number;
  platformId: number;
  colorIndex: number; // 0..3 or -1 for neutral grey
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  targetY: number;
  active: boolean;
  respawnTime: number; // in seconds until respawn if inactive and not neutral
  isNeutral: boolean;
  velocity?: THREE.Vector3; // for scattered physics
  angularVelocity?: THREE.Vector3;
  spawnScale: number;
}

export interface ModifierGate {
  id: number;
  platformId: number;
  value: number; // e.g. +6 or -7
  position: THREE.Vector3;
  width: number;
  mesh: THREE.Group;
  cooldownTimer: number;
  bannerMesh: THREE.Mesh;
  active: boolean;
}

export interface GameSettings {
  level: number;
  soundEnabled: boolean;
  botSpeedFactor: number;
  stepsPerBridge: number;
}
