// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
import * as THREE from 'three';

/** the light at the end of the tunnel: chapters 01 and 02 both show it while the story passes from one to the other */
export function tunnelExit(z) {
	const m = new THREE.Mesh(new THREE.CircleGeometry(5.62, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5f7fd8').multiplyScalar(1.1), transparent: true, fog: false }));
	m.position.set(0, 2.6, z);
	m.userData.noProbe = true;
	return m;
}
