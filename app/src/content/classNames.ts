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

const classNameAliases = {
  'Apple___Apple_scab': 'apple__apple_scab',
  'Apple___Black_rot': 'apple__black_rot',
  'Apple___Cedar_apple_rust': 'apple__cedar_apple_rust',
  'Apple___healthy': 'apple__healthy',
  'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot': 'corn__gray_leaf_spot',
  'Corn_(maize)___Common_rust_': 'corn__common_rust',
  'Corn_(maize)___Northern_Leaf_Blight': 'corn__northern_leaf_blight',
  'Corn_(maize)___healthy': 'corn__healthy',
  'Tomato___Bacterial_spot': 'tomato__bacterial_spot',
  'Tomato___Early_blight': 'tomato__early_blight',
  'Tomato___Late_blight': 'tomato__late_blight',
  'Tomato___Leaf_Mold': 'tomato__leaf_mold',
  'Tomato___Septoria_leaf_spot': 'tomato__septoria_leaf_spot',
  'Tomato___Spider_mites Two-spotted_spider_mite': 'tomato__spider_mites',
  'Tomato___Target_Spot': 'tomato__target_spot',
  'Tomato___Tomato_Yellow_Leaf_Curl_Virus': 'tomato__yellow_leaf_curl_virus',
  'Tomato___Tomato_mosaic_virus': 'tomato__mosaic_virus',
  'Tomato___healthy': 'tomato__healthy',
} satisfies Record<string, keyof typeof englishClassNames>;

export type ClassNameLocale = 'en';

export function getCanonicalClassName(className: string): string {
  return classNameAliases[className] ?? className;
}

export function getClassDisplayName(className: string, locale: ClassNameLocale = 'en'): string {
  const canonicalClassName = getCanonicalClassName(className);
  if (locale === 'en' && englishClassNames[canonicalClassName]) {
    return englishClassNames[canonicalClassName];
  }

  // Keep unfamiliar labels readable too, including older model outputs that use
  // PlantVillage's `___` separator.
  return canonicalClassName
    .replaceAll('___', ' · ')
    .replaceAll('__', ' · ')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
