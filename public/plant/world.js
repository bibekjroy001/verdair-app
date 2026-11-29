// Builds the pot, the plant and the weather particles once and puts them in the scene.
import { buildModernPot } from './pot.js';
import { scene } from './stage.js';
import { buildBotanicalPlant } from './plant.js';
import { createAtmosphericParticles } from './particles.js';

export const potObj = buildModernPot();
scene.add(potObj.group);

export const plantObj = buildBotanicalPlant(potObj.soilHeight);
scene.add(plantObj.root);

export const weatherParticles = createAtmosphericParticles();
scene.add(weatherParticles.group);
