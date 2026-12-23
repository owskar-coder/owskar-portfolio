// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Loading: gzip-packed models (static hosts don't compress .glb) and textures decoded off the main thread.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let CFG = { base: '/story/', anisotropy: 4, half: false };
export const configureAssets = (o) => (CFG = { ...CFG, ...o });

/** fetch with a few patient retries: phones lose the network for a moment all the time */
async function get(url) {
	for (let n = 0; ; n++) {
		try {
			const r = await fetch(CFG.base + url);
			if (!r.ok) throw new Error(`${r.status} ${url}`);
			return await r.arrayBuffer();
		} catch (e) {
			if (n >= 3) throw e;
			await new Promise((ok) => setTimeout(ok, 400 * 2 ** n));
		}
	}
}

/** a model file, gzip-packed or plain */
export async function loadModel(url) {
	let b = await get(url);
	const h = new Uint8Array(b, 0, 2);
	if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
	return gltf.parseAsync(b, '');
}

const textures = new Map();
/**
 * @param {string} url relative to /story/
 * @param {{ srgb?: boolean, repeat?: boolean, mips?: boolean }} [o]
 */
export function loadTexture(url, { srgb = false, repeat = false, mips = true, full = false } = {}) {
	if (!textures.has(url))
		textures.set(
			url,
			(async () => {
				const opt = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
				let img = await createImageBitmap(new Blob([await get(url)]), opt);
				if (CFG.half && !full && img.width > 512) {
					const s = await createImageBitmap(img, { ...opt, resizeWidth: img.width >> 1, resizeHeight: img.height >> 1, resizeQuality: 'high' });
					img.close();
					img = s;
				}
				const t = new THREE.Texture(img);
				t.flipY = false;
				t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
				if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
				t.generateMipmaps = mips;
				t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
				t.anisotropy = mips ? CFG.anisotropy : 1;
				t.needsUpdate = true;
				return t;
			})().catch((e) => {
				textures.delete(url); // so a later visit can try again
				throw e;
			})
		);
	return textures.get(url);
}
