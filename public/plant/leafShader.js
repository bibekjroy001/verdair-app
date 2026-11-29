// Adds weather to the leaf colours: tint, yellowing, soot, dust, frost, heat bleaching and wetness.
// The three pieces below are pasted into three.js's built-in material shader at the "#include" lines they start with.
import { noiseGlsl } from './noiseGlsl.js';

// Declares the numbers the page sends in each frame (uniforms) and the noise functions.
export const LEAF_COMMON = `#include <common>
        uniform vec3 uLeafTint;
        uniform float uChlorosis;
        uniform float uSoot;
        uniform float uDust;
        uniform float uFrost;
        uniform float uHeatBleach;
        uniform float uWet;
        ${noiseGlsl('leaf')}`;

// Changes the colour of every leaf pixel. Each block below blends the colour towards one weather look.
export const LEAF_MAP = `#include <map_fragment>
        #ifdef USE_MAP
          float nFine = leafNoise(vMapUv * 42.0);
          float nMed = leafNoise(vMapUv * 12.0);
          float centerGutter = 1.0 - smoothstep(0.0, 0.38, abs(vMapUv.x - 0.5));
          float edgeMask = smoothstep(0.26, 0.48, abs(vMapUv.x - 0.5));
          float tipMask = smoothstep(0.66, 0.97, vMapUv.y);

          // Yellowing from poor air, and pale bleaching from strong sun
          diffuseColor.rgb *= uLeafTint;
          vec3 chloroticTone = vec3(0.40, 0.41, 0.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, chloroticTone, uChlorosis * (0.32 + 0.42 * (1.0 - centerGutter)));

          vec3 bleachTone = vec3(0.64, 0.66, 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, bleachTone, uHeatBleach * (0.38 + 0.45 * edgeMask + 0.25 * tipMask));

          // Wet leaves look darker
          diffuseColor.rgb *= mix(1.0, 0.78, uWet);

          // Grey-brown soot film that keeps the veins visible and never turns fully black
          float ashGrain = 0.62 + 0.38 * nFine;
          float sootPatch = uSoot * (0.38 + 0.48 * centerGutter + 0.16 * edgeMask) * (0.70 + 0.30 * nMed) * ashGrain;
          vec3 oliveAshPatina = mix(vec3(0.22, 0.20, 0.15), vec3(0.28, 0.25, 0.19), nMed);
          diffuseColor.rgb = mix(diffuseColor.rgb, oliveAshPatina, clamp(sootPatch * 0.54, 0.0, 0.52));

          // Dull sandy dust layer
          float dustMask = uDust * (0.55 + 0.45 * nFine) * (0.65 + 0.35 * centerGutter + 0.2 * edgeMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.59, 0.36), clamp(dustMask * 0.76, 0.0, 0.80));

          // White frost crystals along the leaf edges and the tip
          float crystalRidge = 1.0 - abs(leafNoise(vMapUv * vec2(74.0, 136.0)) * 2.0 - 1.0);
          float crystalFine = pow(clamp(crystalRidge, 0.0, 1.0), 1.8);
          float lacyBand = smoothstep(0.32, 0.495, abs(vMapUv.x - 0.5)) * 0.88 + smoothstep(0.72, 0.985, vMapUv.y) * 0.95;
          float rimeMask = uFrost * clamp(lacyBand, 0.0, 1.0) * smoothstep(0.18, 0.82, crystalFine * 0.65 + nFine * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.95, 1.0), clamp(rimeMask * 0.92, 0.0, 0.92));
        #endif`;

// Roughness is how matt a surface looks. Soot and dust make leaves matt, water makes them shiny.
export const LEAF_ROUGHNESS = `#include <roughnessmap_fragment>
        #ifdef USE_MAP
          roughnessFactor = mix(roughnessFactor, 0.78, clamp(uSoot * 0.75, 0.0, 0.78));
          roughnessFactor = mix(roughnessFactor, 0.94, clamp(uDust * 0.90, 0.0, 0.92));
          roughnessFactor = mix(roughnessFactor, 0.10, clamp(uWet, 0.0, 1.0));
        #endif`;
