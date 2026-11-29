// Small GLSL (graphics card language) noise functions that the leaf and pot shaders paste into their code.
/** Value noise gives smooth random patches. The prefix keeps function names unique when two shaders each include it. */
export const noiseGlsl = (prefix) => `
        float ${prefix}Hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float ${prefix}Noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(${prefix}Hash(i), ${prefix}Hash(i + vec2(1.0, 0.0)), f.x),
            mix(${prefix}Hash(i + vec2(0.0, 1.0)), ${prefix}Hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }`;
