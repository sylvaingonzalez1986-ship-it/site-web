import { expect, test } from "vitest";
import { Vector3 } from "three";
import { createLibraryReader } from "./library-activity";

test("the visitor lowers the magnifier over the plate and returns to rest", () => {
  const reader = createLibraryReader();
  try {
    const lens = reader.object.getObjectByName("loupe-de-lecture")!;
    expect(lens.parent?.name).toBe("working-hand");
    const centre = () => lens.localToWorld(new Vector3(0, .068, .19));
    const start = centre();
    for (let frame = 0; frame <= 24; frame++) {
      reader.read(frame / 24);
      const position = centre();
      expect(position.y).toBeGreaterThan(.96);
      if (frame === 12) {
        expect(position.y).toBeLessThan(start.y - .06);
        expect(position.x).toBeGreaterThan(4.35);
        expect(position.x).toBeLessThan(4.73);
        expect(position.z).toBeGreaterThan(.26);
        expect(position.z).toBeLessThan(.71);
      }
    }
    expect(centre().distanceTo(start)).toBeLessThan(.001);
  } finally {
    reader.dispose();
  }
});
