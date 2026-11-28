export const LEAF_COMMON = `#include <common>
        uniform vec3 uLeafTint;
        uniform float uChlorosis;
        uniform float uSoot;
        uniform float uDust;
        uniform float uFrost;
        uniform float uHeatBleach;
        uniform float uWet;

        float leafHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float leafNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(leafHash(i), leafHash(i + vec2(1.0, 0.0)), f.x),
            mix(leafHash(i + vec2(0.0, 1.0)), leafHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }`;

export const LEAF_MAP = `#include <map_fragment>
        #ifdef USE_MAP
          float nFine = leafNoise(vMapUv * 42.0);
          float nMed = leafNoise(vMapUv * 12.0);
          float centerGutter = 1.0 - smoothstep(0.0, 0.38, abs(vMapUv.x - 0.5));
          float edgeMask = smoothstep(0.26, 0.48, abs(vMapUv.x - 0.5));
          float tipMask = smoothstep(0.66, 0.97, vMapUv.y);

          // Olive-chlorosis & UV heat bleach shift
          diffuseColor.rgb *= uLeafTint;
          vec3 chloroticTone = vec3(0.40, 0.41, 0.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, chloroticTone, uChlorosis * (0.32 + 0.42 * (1.0 - centerGutter)));

          vec3 bleachTone = vec3(0.64, 0.66, 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, bleachTone, uHeatBleach * (0.38 + 0.45 * edgeMask + 0.25 * tipMask));

          // Saturated wet cuticle deepening
          diffuseColor.rgb *= mix(1.0, 0.78, uWet);

          // Warm smoky olive-ash patina (preserves venation, never pitch black)
          float ashGrain = 0.62 + 0.38 * nFine;
          float sootPatch = uSoot * (0.38 + 0.48 * centerGutter + 0.16 * edgeMask) * (0.70 + 0.30 * nMed) * ashGrain;
          vec3 oliveAshPatina = mix(vec3(0.22, 0.20, 0.15), vec3(0.28, 0.25, 0.19), nMed);
          diffuseColor.rgb = mix(diffuseColor.rgb, oliveAshPatina, clamp(sootPatch * 0.54, 0.0, 0.52));

          // Matte desert ochre mineral dust patina
          float dustMask = uDust * (0.55 + 0.45 * nFine) * (0.65 + 0.35 * centerGutter + 0.2 * edgeMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.59, 0.36), clamp(dustMask * 0.76, 0.0, 0.80));

          // Delicate crystalline frost rime along leaf margins and distal tip
          float crystalRidge = 1.0 - abs(leafNoise(vMapUv * vec2(74.0, 136.0)) * 2.0 - 1.0);
          float crystalFine = pow(clamp(crystalRidge, 0.0, 1.0), 1.8);
          float lacyBand = smoothstep(0.32, 0.495, abs(vMapUv.x - 0.5)) * 0.88 + smoothstep(0.72, 0.985, vMapUv.y) * 0.95;
          float rimeMask = uFrost * clamp(lacyBand, 0.0, 1.0) * smoothstep(0.18, 0.82, crystalFine * 0.65 + nFine * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.95, 1.0), clamp(rimeMask * 0.92, 0.0, 0.92));
        #endif`;

export const LEAF_ROUGHNESS = `#include <roughnessmap_fragment>
        #ifdef USE_MAP
          roughnessFactor = mix(roughnessFactor, 0.78, clamp(uSoot * 0.75, 0.0, 0.78));
          roughnessFactor = mix(roughnessFactor, 0.94, clamp(uDust * 0.90, 0.0, 0.92));
          roughnessFactor = mix(roughnessFactor, 0.10, clamp(uWet, 0.0, 1.0));
        #endif`;
