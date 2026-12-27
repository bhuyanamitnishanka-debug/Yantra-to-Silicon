const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const assetPath = (filename: string): string =>
  `${BASE}assets/aistudio/${filename}`;

export const MEDIA_ASSETS = {
  evolutionVideo: assetPath(
    'Evolution_of_calculation_technol__ea4ffd01_31e9ddb2.mp4'
  ),
  comparingCalculatorsVideo: assetPath(
    'Comparing_mechanical_calculators__fdc91b31_c7c1776e.mp4'
  ),
  astrolabeAssemblingVideo: assetPath(
    'Astrolabe_components_assembling___8ac2b281_63143ee2.mp4'
  ),
  pascalVideo: assetPath(
    'Pascal_builds_mechanical_calculator_e24a321d_9fce8e9f.mp4'
  ),
  leibnizVideo: assetPath(
    'Leibniz_inventing_stepped_drum_50449b4b_4213dc49.mp4'
  ),
  leibnizExplodedImage: assetPath('image_2580f0da.png'),
  astrolabeExplodedImage: assetPath('image_ba273a76.png'),
  pioneersPortraitImage: assetPath('image_3501b4cd.png'),
} as const;
