// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
// Air. Replaces three's linear fog with haze that thickens naturally with distance and lights up
// toward the sun. Import this before any material is compiled.

import * as THREE from 'three';

// plain objects on purpose: three copies uniforms per material, but shares values it doesn't recognise
export const AIR = { fogSunDir: { value: { x: 0, y: 1, z: 0 } }, fogSunColor: { value: { x: 0, y: 0, z: 0 } } };

const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vFogPos;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n\tvFogPos = mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n\tuniform vec3 fogColor, fogSunDir, fogSunColor;\n\tvarying vec3 vFogPos;\n\tuniform float fogNear, fogFar;\n#endif';
C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
	float fogDist = length( vFogPos );
	float fogFactor = 1.0 - exp( - 2.6 * max( 0.0, fogDist - fogNear ) / max( 1.0, fogFar - fogNear ) );
	vec3 fogTint = fogColor + fogSunColor * pow( max( dot( vFogPos / max( fogDist, 1e-3 ), fogSunDir ), 0.0 ), 7.0 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, fogFactor );
#endif`;
for (const n of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'sprite', 'dashed']) if (THREE.ShaderLib[n]) Object.assign(THREE.ShaderLib[n].uniforms, AIR);
