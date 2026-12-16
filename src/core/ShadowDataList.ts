import { MAX_SHADOW_SLOTS } from './render-passes/shadow/shadowPassUtils';
import type { CascadeSlot } from './render-passes/shadow/shadowPassUtils';

const FLOATS_PER_SHADOW_SLOT = 24;

/**
 * Both shadow shaders read the first point face's origin and normal bias in place of cascade splits
 * and rely on 1e30 for unused splits so `step(splits, viewDepth)` never counts them as crossed
 */
function writeCascadeSlot(slot: CascadeSlot, buffer: Float32Array, offset: number, isFirstPointFace: boolean): void {
  buffer.set(slot.cameraData.viewProjection.elements, offset);

  buffer[offset + 16] = slot.bias;
  buffer[offset + 17] = slot.normalBias;
  buffer[offset + 18] = slot.mapSize;
  buffer[offset + 19] = slot.cascadeCount;

  if (isFirstPointFace) {
    const position = slot.cameraData.position;
    buffer[offset + 20] = position.x;
    buffer[offset + 21] = position.y;
    buffer[offset + 22] = position.z;
    buffer[offset + 23] = slot.normalBias;
    return;
  }

  const splits = slot.splits;
  buffer[offset + 20] = splits?.[0] ?? 1e30;
  buffer[offset + 21] = splits?.[1] ?? 1e30;
  buffer[offset + 22] = splits?.[2] ?? 1e30;
  buffer[offset + 23] = splits?.[3] ?? 1e30;
}

/**
 * The view's shadow slots, one per light and cascade, with a light's cascade `c` at `light._shadowDataIndex + c`;
 * `data` is `uShadowData`'s value on both backends, so it never reallocates, and `add` doesn't bounds-check:
 * `_claimShadowSlots` stops at `MAX_SHADOW_SLOTS`
 * @internal
 */
export class ShadowDataList {
  /** Entries at and above `count` are stale */
  public readonly data = new Float32Array(MAX_SHADOW_SLOTS * FLOATS_PER_SHADOW_SLOT);
  private _count = 0;

  get count(): number {
    return this._count;
  }

  public reset(): void {
    this._count = 0;
  }

  public add(slot: CascadeSlot, isFirstPointFace: boolean): void {
    writeCascadeSlot(slot, this.data, this._count * FLOATS_PER_SHADOW_SLOT, isFirstPointFace);
    this._count++;
  }
}
