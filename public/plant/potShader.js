// Adds weather to the pot and soil colours: wet, dusty and frosty looks, drawn by the graphics card.
import { noiseGlsl } from './noiseGlsl.js';

// Uniforms are numbers the page sends to the shader every frame. blend.js moves them towards the active scene.
export const potUniforms = {
  uPotWet: { value: 0.0 },
  uPotDust: { value: 0.0 },
  uPotFrost: { value: 0.0 },
};

// The pieces below are pasted into three.js's built-in material shader at the "#include" lines they start with.
// The vertex part passes the position and direction of each surface point on to the colour part.
const VERTEX_COMMON = `#include <common>
        varying vec3 vObjPos;
        varying vec3 vObjNormal;`;

const VERTEX_BEGIN = `#include <begin_vertex>
        vObjPos = position;
        vObjNormal = normal;`;

const FRAGMENT_COMMON = `#include <common>
        uniform float uPotWet;
        uniform float uPotDust;
        uniform float uPotFrost;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
${noiseGlsl('pot')}`;

// Colour of the soil: darker when wet, sandy under dust, and pale speckles away from the plant when frosted.
const SOIL_MAP = `#include <map_fragment>
          #ifdef USE_MAP
            float sNoise = potNoise(vObjPos.xy * 18.0);
            float sFine = potNoise(vObjPos.xy * 44.0);
            diffuseColor.rgb *= mix(1.0, 0.44, clamp(uPotWet, 0.0, 1.0));
            float soilSand = uPotDust * (0.58 + 0.42 * (0.6 * sNoise + 0.4 * sFine));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.52, 0.34), clamp(soilSand * 0.82, 0.0, 0.84));
            float rSoil = length(vObjPos.xy);
            float soilFrost = uPotFrost * smoothstep(0.14, 0.42, rSoil) * smoothstep(0.42, 0.82, sNoise * 0.6 + sFine * 0.4);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.92, 0.98), clamp(soilFrost * 0.62, 0.0, 0.65));
          #endif`;

// Colour of the pot: darker when wet, sandy on the faces that point up, and icy near the rim.
const POT_MAP = `#include <map_fragment>
          #ifdef USE_MAP
            float pNoise = potNoise(vObjPos.xz * 14.0 + vec2(vObjPos.y * 9.0, 0.0));
            float pFine = potNoise(vObjPos.xz * 36.0 + vec2(0.0, vObjPos.y * 24.0));
            diffuseColor.rgb *= mix(1.0, 0.54, clamp(uPotWet, 0.0, 1.0));
            float upBias = 0.42 + 0.58 * smoothstep(-0.25, 0.72, vObjNormal.y);
            float sandPatina = uPotDust * upBias * (0.62 + 0.38 * (0.55 * pNoise + 0.45 * pFine));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.54, 0.35), clamp(sandPatina * 0.74, 0.0, 0.76));
            float rimIce = uPotFrost * smoothstep(0.74, 0.85, vObjPos.y) * smoothstep(0.35, 0.78, pFine);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.93, 0.99), clamp(rimIce * 0.58, 0.0, 0.60));
          #endif`;

// Roughness is how matt a surface looks. Wet surfaces turn shiny and dusty ones turn matt.
const roughnessChunk = (wetRoughness, dustRoughness) => `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, ${wetRoughness}, clamp(uPotWet, 0.0, 1.0));
          roughnessFactor = mix(roughnessFactor, ${dustRoughness}, clamp(uPotDust, 0.0, 1.0));`;

const SOIL_ROUGHNESS = roughnessChunk('0.36', '0.98');
const POT_ROUGHNESS = roughnessChunk('0.24', '0.96');

// Tells three.js to add the weather code above to a pot or soil material.
// The cache key lets the pot and the soil keep separate compiled shaders.
export function applyPotSoilShader(material, isSoil, cacheKey) {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, potUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_COMMON)
      .replace('#include <begin_vertex>', VERTEX_BEGIN);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_COMMON)
      .replace('#include <map_fragment>', isSoil ? SOIL_MAP : POT_MAP)
      .replace('#include <roughnessmap_fragment>', isSoil ? SOIL_ROUGHNESS : POT_ROUGHNESS);
  };
}
