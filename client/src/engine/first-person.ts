import * as THREE from 'three';
import type { InputSource } from './input.ts';

const origin = new THREE.Vector2();

export class FirstPerson {
  private readonly direction = new THREE.Vector2();
  x = 0;
  z = 0;
  yaw = 0;
  pitch = 0;

  reset(x: number, z: number, yaw: number, pitch: number) {
    Object.assign(this, { x, z, yaw, pitch });
  }

  look(horizontal: number, vertical: number) {
    this.yaw = THREE.MathUtils.euclideanModulo(this.yaw - horizontal, Math.PI * 2);
    this.pitch = THREE.MathUtils.clamp(this.pitch - vertical, -1.28, 1.28);
  }

  move(input: InputSource, seconds: number, speed: number, walkable: (x: number, z: number) => boolean) {
    this.look(
      (Number(input.isActive('LOOK_RIGHT')) - Number(input.isActive('LOOK_LEFT'))) * seconds * 1.45,
      (Number(input.isActive('LOOK_DOWN')) - Number(input.isActive('LOOK_UP'))) * seconds * 1.25,
    );
    this.direction.set(
      Number(input.isActive('MOVE_RIGHT')) - Number(input.isActive('MOVE_LEFT')),
      Number(input.isActive('MOVE_BACKWARD')) - Number(input.isActive('MOVE_FORWARD')),
    );
    if (!this.direction.lengthSq()) return false;
    this.direction.normalize().rotateAround(origin, -this.yaw).multiplyScalar(speed * seconds);
    const { x, y: z } = this.direction;
    if (walkable(this.x + x, this.z)) this.x += x;
    if (walkable(this.x, this.z + z)) this.z += z;
    return true;
  }

  aim(camera: THREE.PerspectiveCamera, height: number) {
    camera.position.set(this.x, height, this.z);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }
}
