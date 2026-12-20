import { route, colour, type Snapshot } from "./Operations";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Plan, Point } from "./model";
export default function Twin({ p, live }: { p: Plan; live: Snapshot }) {
  const update = useRef<(l: Snapshot) => void>(() => {});
  const host = useRef<HTMLDivElement>(null),
    [error, fail] = useState(false);
  useEffect(() => {
    const el = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      fail(true);
      return;
    }
    el.append(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(40, 1, 1, 8000);
    camera.position.set(620, 940, 1020);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.minDistance = 40;
    controls.maxDistance = 3000;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();
    scene.background = new T.Color(0x0b182c);
    scene.add(new T.HemisphereLight(0xffffff, 0x526a98, 1.8));
    const sun = new T.DirectionalLight(0xffffff, 2);
    sun.position.set(5, 10, 3);
    scene.add(sun);
    const cube = new T.BoxGeometry();
    function boxes(color: number, items: T.Object3D[]) {
      if (!items.length) return;
      const mesh = new T.InstancedMesh(
        cube,
        new T.MeshStandardMaterial({ color }),
        items.length,
      );
      items.forEach((x, i) => {
        x.updateMatrix();
        mesh.setMatrixAt(i, x.matrix);
      });
      scene.add(mesh);
      return mesh;
    }
    function box(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
    ) {
      const o = new T.Object3D();
      o.position.set(x - 500, y, z - 325);
      o.scale.set(w, h, l);
      return o;
    }
    function line(a: Point, b: Point, h: number, w: number, y: number) {
      const o = box(
        (a.X + b.X) / 2,
        y,
        (a.Y + b.Y) / 2,
        Math.hypot(a.X - b.X, a.Y - b.Y),
        h,
        w,
      );
      o.rotation.y = -Math.atan2(b.Y - a.Y, b.X - a.X);
      return o;
    }
    boxes(0x243c58, [box(500, -4, 325, 1000, 8, 650)]);
    boxes(
      0x9db4c7,
      p.Walls.map((w) => line(w.A, w.B, 38, 5, 19)),
    );
    const devices = boxes(
      0xffffff,
      p.Devices.map((d) => box(d.X, 14, d.Y, 22, 28, 22)),
    );
    const ids = new Map(p.Devices.map((d) => [d.ID, d]));
    boxes(
      0xffab47,
      p.Cables.flatMap((c) => {
        const pts = route(c, ids);
        return pts.slice(1).map((b, i) => line(pts[i], b, 3, 3, 12));
      }),
    );
    const draw = () => renderer.render(scene, camera);
    update.current = (snapshot) => {
      if (!devices) return;
      p.Devices.forEach((d, i) => {
        devices.setColorAt(
          i,
          new T.Color(
            d.LocalAdapter ? colour(snapshot.get(d.LocalAdapter)) : "#35dfef",
          ),
        );
      });
      if (devices.instanceColor) devices.instanceColor.needsUpdate = true;
      draw();
    };
    const resize = new ResizeObserver(() => {
      if (!el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      draw();
    });
    resize.observe(el);
    controls.addEventListener("change", draw);
    return () => {
      update.current = () => {};
      resize.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) {
          o.dispose();
          o.material.dispose();
        }
      });
      cube.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [p]);
  useEffect(() => update.current(live), [p, live]);
  return (
    <>
      <p>
        Drag to orbit · Scroll to zoom · Green active adapter, red down, grey
        unavailable, amber cables · Heights are schematic
      </p>
      {error && <strong>WebGL unavailable. Use Floor plan.</strong>}
      <div ref={host} style={{ height: "65vh" }} />
    </>
  );
}
