/**
 * Human readable class labels for UI. Keep model class IDs unchanged; those are
 * used for inference, saved scans, and advice lookup. Add translations here when
 * the app's locale support is introduced.
 */
const englishClassNames: Record<string, string> = {
  apple__apple_scab: 'Apple · Apple scab',
  apple__black_rot: 'Apple · Black rot',
  apple__cedar_apple_rust: 'Apple · Cedar apple rust',
  apple__healthy: 'Healthy apple leaf',
  corn__gray_leaf_spot: 'Corn · Gray leaf spot',
  corn__common_rust: 'Corn · Common rust',
  corn__northern_leaf_blight: 'Corn · Northern leaf blight',
  corn__healthy: 'Healthy corn leaf',
  tomato__bacterial_spot: 'Tomato · Bacterial spot',
  tomato__early_blight: 'Tomato · Early blight',
  tomato__late_blight: 'Tomato · Late blight',
  tomato__leaf_mold: 'Tomato · Leaf mold',
  tomato__septoria_leaf_spot: 'Tomato · Septoria leaf spot',
  tomato__spider_mites: 'Tomato · Spider mites',
  tomato__target_spot: 'Tomato · Target spot',
  tomato__yellow_leaf_curl_virus: 'Tomato · Yellow leaf curl virus',
  tomato__mosaic_virus: 'Tomato · Mosaic virus',
  tomato__healthy: 'Healthy tomato leaf',
};

export type ClassNameLocale = 'en';

export function getClassDisplayName(className: string, locale: ClassNameLocale = 'en'): string {
  if (locale === 'en' && englishClassNames[className]) return englishClassNames[className];

  // Keep unfamiliar labels readable too, including older model outputs that use
  // PlantVillage's `___` separator.
  return className
    .replaceAll('___', ' · ')
    .replaceAll('__', ' · ')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
