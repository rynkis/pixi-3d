import { getApp, renderFrame } from '@test-utils';
import type { Renderer } from 'pixi.js';
import { expect, it } from 'vitest';

import { CubeGeometry } from '~/geometry/CubeGeometry';
import { PlaneGeometry } from '~/geometry/PlaneGeometry';
import { Material3D } from '~/materials/pbr/Material3D';
import { PointLight } from '~/scene/lights/PointLight';
import { Mesh3D } from '~/scene/Mesh3D';
import { View3D } from '~/scene/View3D';

const SIZE = 101;
const CENTER = ((SIZE * SIZE - 1) / 2) * 4;

for (const preference of ['webgl', 'webgpu'] as const) {
  it.each(['manual', 3] as const)(`keeps the seam shadow until refresh (${preference}, %s)`, async (update) => {
    const app = await getApp<Renderer>({
      id: `point-shadow-${preference}`,
      appOptions: { preference, width: SIZE, height: SIZE, autoStart: false },
    });
    try {
      expect(app.renderer.name).toBe(preference);
      const view = new View3D({ width: SIZE, height: SIZE, shadowQuality: 'low' });
      app.stage.addChild(view);
      view.camera.position.set(0.5, 1, 0.01);
      view.camera.lookAt({ x: 0.5, y: 0, z: 0 });

      const floor = new Mesh3D({
        geometry: new PlaneGeometry({ width: 4, height: 4 }),
        material: new Material3D({ metallic: 0, roughness: 1 }),
        castShadow: false,
      });
      floor.rotation.set(-Math.PI / 2, 0, 0);
      const caster = new Mesh3D({
        geometry: new CubeGeometry({ width: 0.12, height: 0.12, depth: 0.12 }),
        material: new Material3D(),
        castShadow: true,
      });
      caster.position.set(0.25, 0.251, 0);
      const light = new PointLight({ intensity: 3, range: 5, castShadow: true, shadow: { update } });
      light.position.set(0, 0.502, 0);
      view.root.addChild(floor, caster, light);

      const initial = await renderFrame(app);
      light.position.x = 1.3;
      const frozen = await renderFrame(app);
      if (update === 'manual') light.refreshShadows();
      const refreshed = await renderFrame(app);

      expect.soft(initial[CENTER], 'normal bias crosses from -Y to +X').toBeLessThan(10);
      expect.soft(frozen[CENTER], 'the old shadow still covers the floor').toBeLessThan(10);
      expect(refreshed[CENTER], 'the moved lamp lights the floor').toBeGreaterThan(100);
    } finally {
      app.destroy(true, true);
    }
  });
}
