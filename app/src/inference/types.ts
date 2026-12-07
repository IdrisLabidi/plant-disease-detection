export type InferenceSource = 'server' | 'device';
export const MODEL_NAMES = [
  'resnet50',
  'mobilenet',
  'convnext_plantvillage',
  'convnext_plantdoc',
] as const;
export type ModelName = (typeof MODEL_NAMES)[number];
export type ConvnextVariant = 'convnext_plantvillage' | 'convnext_plantdoc';
export type ModelFamily = 'resnet50' | 'mobilenet' | 'convnext';

export const CONVNEXT_ENVIRONMENTS = [
  {
    value: 'convnext_plantvillage' as const,
    badge: '99.6% STUDIO PRECISION · 38 CLASSES',
    title: 'Clean / Studio Leaf',
    description:
      'Best for centered leaf photos & clean lighting — broadest coverage across 14 crops and 38 diseases.',
  },
  {
    value: 'convnext_plantdoc' as const,
    badge: 'FIELD-TUNED · OUTDOOR READY',
    title: 'Real Field Photo',
    description:
      'Trained for natural outdoor backgrounds & angles on Apple, Corn & Tomato.',
  },
] as const;

export function isConvnextModel(model: ModelName): model is ConvnextVariant {
  return model === 'convnext_plantvillage' || model === 'convnext_plantdoc';
}

export function formatModelLabel(model: string): string {
  switch (model) {
    case 'resnet50':
      return 'ResNet 50';
    case 'mobilenet':
      return 'MobileNet';
    case 'convnext_plantvillage':
      return 'ConvNeXt · Studio (38 classes)';
    case 'convnext_plantdoc':
      return 'ConvNeXt · Field (PlantDoc)';
    case 'convnext':
      return 'ConvNeXt';
    default:
      return model
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}

export type TopPrediction = {
  className: string;
  probability: number;
};

export type ScanResult = {
  scanId?: string;
  source: InferenceSource;
  modelName: ModelName;
  modelVersion: string;
  top3: TopPrediction[];
  unsure: boolean;
  lesionAreaFrac: number | null;
  maskUri: string | null;
  latencyMs: number;
};

export interface Inferencer {
  predict(imageUri: string, options: { model: ModelName; segment?: boolean }): Promise<ScanResult>;
}
