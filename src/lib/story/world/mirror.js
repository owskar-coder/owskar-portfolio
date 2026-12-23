// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Real reflections for wet streets and polished floors: the scene drawn again from below the floor,
// then blurred by each surface's roughness when it is looked up.

import * as THREE from 'three';

export const MIRROR = { tMirror: { value: null }, uMirrorMat: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uMirrorPx: { value: new THREE.Vector2(1, 1) } };

export function createMirror(renderer) {
	const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
	const cam = new THREE.PerspectiveCamera();
	const S = new THREE.Matrix4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
	const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), flip = new THREE.Matrix4().makeScale(1, -1, 1);
	MIRROR.tMirror.value = rt.texture;
	return {
		setSize(w, h) {
			rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h)));
			MIRROR.uMirrorPx.value.set(1 / rt.width, 1 / rt.height);
		},
		/** @param {number} y height of the mirror plane */
		render(scene, camera, y) {
			camera.updateMatrixWorld();
			// reflect the camera about the plane, then flip its own up axis so triangles keep their winding
			S.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
			cam.matrixAutoUpdate = false;
			cam.matrix.multiplyMatrices(S, camera.matrixWorld).multiply(flip);
			cam.matrix.decompose(cam.position, cam.quaternion, cam.scale);
			cam.matrixWorld.copy(cam.matrix);
			cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
			cam.projectionMatrix.copy(flip).multiply(camera.projectionMatrix).multiply(flip);
			cam.far = camera.far;
			cam.near = camera.near;
			MIRROR.uMirrorMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
			// clip everything under the floor (oblique near plane)
			plane.set(new THREE.Vector3(0, 1, 0), -y + 0.004).applyMatrix4(cam.matrixWorldInverse);
			clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
			const e = cam.projectionMatrix.elements;
			q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
			clip.multiplyScalar(2 / clip.dot(q));
			e[2] = clip.x;
			e[6] = clip.y;
			e[10] = clip.z + 1;
			e[14] = clip.w;
			cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
			const auto = renderer.shadowMap.autoUpdate, on = MIRROR.uMirrorOn.value;
			renderer.shadowMap.autoUpdate = false;
			MIRROR.uMirrorOn.value = 0;
			MIRROR.tMirror.value = null;
			renderer.setRenderTarget(rt);
			renderer.clear();
			renderer.render(scene, cam);
			renderer.setRenderTarget(null);
			renderer.shadowMap.autoUpdate = auto;
			MIRROR.uMirrorOn.value = on;
			MIRROR.tMirror.value = rt.texture;
		},
		dispose: () => rt.dispose()
	};
}
