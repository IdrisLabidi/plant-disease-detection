import { Asset } from 'expo-asset';
import * as ImageManipulator from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import RNBlobUtil from 'react-native-blob-util';
import {
  createClassifier,
  createSemanticSegmenter,
  type Classifier,
  type ClassifierOptions,
  type SemanticSegmenter,
  type SemanticSegmenterOptions,
} from 'react-native-executorch';

import type { Inferencer, ModelName, ScanResult } from './types';

// Keep model assets as static requires so Metro bundles them into the native app.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SEGMENTATION_PTE = require('../../assets/models/segmentation.pte');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const CLASSIFICATION_PTE = require('../../assets/models/classification.pte');
const MODEL_VERSION = 'mobilenet-v3-plantvillage-v1';
const SEGMENTATION_SIZE = 256;

type ImageBuffer = {
  data: Uint8Array;
  width: number;
  height: number;
  format: 'rgb' | 'rgba' | 'bgr' | 'bgra' | 'gray';
  layout: 'hwc';
};

function assetUriToPath(uri: string | null): string {
  if (!uri?.startsWith('file://')) {
    throw new Error('The bundled model was not downloaded to a local file. Please restart the app and try again.');
  }
  return decodeURIComponent(uri.slice('file://'.length));
}

async function getLocalModelPath(assetModule: number): Promise<string> {
  const asset = Asset.fromModule(assetModule);
  await asset.downloadAsync();
  const path = assetUriToPath(asset.localUri);
  if (!(await RNBlobUtil.fs.exists(path))) {
    throw new Error('The model file is missing from the device cache. Rebuild and reinstall the Android app.');
  }
  return path;
}

const SEGMENTATION_LABELS = ['background', 'diseased_region'] as const;
const CLASSIFICATION_LABELS = [
  'Apple___Apple_scab',
  'Apple___Black_rot',
  'Apple___Cedar_apple_rust',
  'Apple___healthy',
  'Blueberry___healthy',
  'Cherry_(including_sour)___Powdery_mildew',
  'Cherry_(including_sour)___healthy',
  'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot',
  'Corn_(maize)___Common_rust_',
  'Corn_(maize)___Northern_Leaf_Blight',
  'Corn_(maize)___healthy',
  'Grape___Black_rot',
  'Grape___Esca_(Black_Measles)',
  'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)',
  'Grape___healthy',
  'Orange___Haunglongbing_(Citrus_greening)',
  'Peach___Bacterial_spot',
  'Peach___healthy',
  'Pepper,_bell___Bacterial_spot',
  'Pepper,_bell___healthy',
  'Potato___Early_blight',
  'Potato___Late_blight',
  'Potato___healthy',
  'Raspberry___healthy',
  'Soybean___healthy',
  'Squash___Powdery_mildew',
  'Strawberry___Leaf_scorch',
  'Strawberry___healthy',
  'Tomato___Bacterial_spot',
  'Tomato___Early_blight',
  'Tomato___Late_blight',
  'Tomato___Leaf_Mold',
  'Tomato___Septoria_leaf_spot',
  'Tomato___Spider_mites Two-spotted_spider_mite',
  'Tomato___Target_Spot',
  'Tomato___Tomato_Yellow_Leaf_Curl_Virus',
  'Tomato___Tomato_mosaic_virus',
  'Tomato___healthy',
] as const;

const NORMALIZATION_MEAN = [0.485, 0.456, 0.406] as const;
const NORMALIZATION_STD = [0.229, 0.224, 0.225] as const;
const NORMALIZE_OPTS = {
  alpha: NORMALIZATION_STD.map((std) => 1 / (255 * std)),
  beta: NORMALIZATION_MEAN.map((mean, index) => -mean / NORMALIZATION_STD[index]!),
};

const CLASSIFICATION_OPTIONS: ClassifierOptions<(typeof CLASSIFICATION_LABELS)[number]> = {
  resizeMode: 'stretch',
  interpolation: 'linear',
  normalizeOpts: NORMALIZE_OPTS,
  labels: CLASSIFICATION_LABELS,
};

const SEGMENTATION_OPTIONS: SemanticSegmenterOptions<(typeof SEGMENTATION_LABELS)[number]> = {
  resizeMode: 'stretch',
  interpolation: 'linear',
  outInterpolation: 'nearest',
  normalizeOpts: NORMALIZE_OPTS,
  labels: SEGMENTATION_LABELS,
};

function toFilePath(uri: string): string {
  if (uri.startsWith('file://')) return uri.slice('file://'.length);
  if (uri.startsWith('content://')) return uri;
  return uri;
}

async function readJpeg(uri: string): Promise<ImageBuffer> {
  let bytes: Uint8Array;
  try {
    bytes = await RNBlobUtil.fs.readFile(toFilePath(uri), 'bytes');
  } catch (error) {
    throw new Error(`Could not read the selected image: ${String(error)}`);
  }

  const decoded = (() => {
    try {
      return jpeg.decode(bytes, {
        useTArray: true,
        formatAsRGBA: true,
        maxMemoryUsageInMB: 64,
      });
    } catch (error) {
      throw new Error(`Could not decode the image as JPEG: ${String(error)}`);
    }
  })();

  if (!decoded.width || !decoded.height || decoded.data.length !== decoded.width * decoded.height * 4) {
    throw new Error('The selected image has invalid pixel data. Please choose another image.');
  }

  return {
    data: decoded.data,
    width: decoded.width,
    height: decoded.height,
    format: 'rgba',
    layout: 'hwc',
  };
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) === 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function uint32(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]);
}

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function pngChunk(name: string, data: Uint8Array): Uint8Array {
  const type = new TextEncoder().encode(name);
  return concatBytes([uint32(data.length), type, data, uint32(crc32(concatBytes([type, data])))]);
}

function encodePngRgba(width: number, height: number, pixels: Uint8Array): Uint8Array {
  const stride = width * 4;
  const scanlines = new Uint8Array((stride + 1) * height);
  for (let row = 0; row < height; row += 1) {
    const target = row * (stride + 1);
    scanlines[target] = 0;
    scanlines.set(pixels.subarray(row * stride, (row + 1) * stride), target + 1);
  }

  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  for (let offset = 0; offset < scanlines.length;) {
    const length = Math.min(65535, scanlines.length - offset);
    const isFinal = offset + length === scanlines.length;
    blocks.push(
      new Uint8Array([
        isFinal ? 1 : 0,
        length & 255,
        (length >>> 8) & 255,
        (~length) & 255,
        ((~length) >>> 8) & 255,
      ]),
      scanlines.subarray(offset, offset + length),
    );
    offset += length;
  }
  blocks.push(uint32(adler32(scanlines)));

  const header = new Uint8Array(13);
  header.set(uint32(width), 0);
  header.set(uint32(height), 4);
  header.set([8, 6, 0, 0, 0], 8);

  return concatBytes([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', concatBytes(blocks)),
    pngChunk('IEND', new Uint8Array()),
  ]);
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64(bytes: Uint8Array): string {
  let encoded = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index]!;
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const second = hasSecond ? bytes[index + 1]! : 0;
    const third = hasThird ? bytes[index + 2]! : 0;
    encoded +=
      BASE64[first >>> 2]! +
      BASE64[((first & 3) << 4) | (second >>> 4)]! +
      (hasSecond ? BASE64[((second & 15) << 2) | (third >>> 6)]! : '=') +
      (hasThird ? BASE64[third & 63]! : '=');
  }
  return encoded;
}

async function saveMask(buffer: ImageBuffer): Promise<string> {
  const png = encodePngRgba(buffer.width, buffer.height, buffer.data);
  const path = `${RNBlobUtil.fs.dirs.CacheDir}/flora-mask-${Date.now()}.png`;
  await RNBlobUtil.fs.writeFile(path, encodeBase64(png), 'base64');
  return `file://${path}`;
}

export class DeviceInferencer implements Inferencer {
  private classifier: Classifier<(typeof CLASSIFICATION_LABELS)[number]> | null = null;
  private segmenter: SemanticSegmenter<(typeof SEGMENTATION_LABELS)[number]> | null = null;
  private classifierPromise: Promise<void> | null = null;
  private segmenterPromise: Promise<void> | null = null;

  private async ensureClassifier(): Promise<Classifier<(typeof CLASSIFICATION_LABELS)[number]>> {
    if (this.classifier) return this.classifier;
    this.classifierPromise ??= this.loadClassifier();
    await this.classifierPromise;
    if (!this.classifier) throw new Error('The on-device classifier did not initialize.');
    return this.classifier;
  }

  private async loadClassifier(): Promise<void> {
    try {
      const modelPath = await getLocalModelPath(CLASSIFICATION_PTE);
      this.classifier = await createClassifier({ modelPath, modelOpts: CLASSIFICATION_OPTIONS });
    } catch (error) {
      this.classifierPromise = null;
      throw error;
    }
  }

  private async ensureSegmenter(): Promise<SemanticSegmenter<(typeof SEGMENTATION_LABELS)[number]>> {
    if (this.segmenter) return this.segmenter;
    this.segmenterPromise ??= this.loadSegmenter();
    await this.segmenterPromise;
    if (!this.segmenter) throw new Error('The on-device lesion segmenter did not initialize.');
    return this.segmenter;
  }

  private async loadSegmenter(): Promise<void> {
    try {
      const modelPath = await getLocalModelPath(SEGMENTATION_PTE);
      this.segmenter = await createSemanticSegmenter({ modelPath, modelOpts: SEGMENTATION_OPTIONS });
    } catch (error) {
      this.segmenterPromise = null;
      throw error;
    }
  }

  async predict(imageUri: string, options: { model: ModelName; segment?: boolean }): Promise<ScanResult> {
    if (options.model !== 'mobilenet') {
      throw new Error('On-device inference currently supports MobileNet only. Select mobilenet or use Server mode.');
    }

    const startedAt = Date.now();
    const image = await readJpeg(imageUri);
    const classifier = await this.ensureClassifier();
    const predictions = await classifier.classify(image, { topk: 3 });
    const top3 = predictions.map(({ label, confidence }) => ({ className: label, probability: confidence }));

    let lesionAreaFrac: number | null = null;
    let maskUri: string | null = null;
    if (options.segment) {
      const segmentImage = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: SEGMENTATION_SIZE, height: SEGMENTATION_SIZE } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG },
      );
      const segmenter = await this.ensureSegmenter();
      const { buffer } = await segmenter.segment(await readJpeg(segmentImage.uri), {
        background: [0, 0, 0, 0],
        diseased_region: [255, 64, 64, 190],
      });
      let lesionPixels = 0;
      for (let index = 3; index < buffer.data.length; index += 4) {
        if (buffer.data[index]! > 0) lesionPixels += 1;
      }
      lesionAreaFrac = lesionPixels / (buffer.width * buffer.height);
      maskUri = await saveMask(buffer);
    }

    return {
      source: 'device',
      modelName: 'mobilenet',
      modelVersion: MODEL_VERSION,
      top3,
      unsure: (top3[0]?.probability ?? 0) < 0.5,
      lesionAreaFrac,
      maskUri,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export function createDeviceInferencer(): Inferencer {
  return new DeviceInferencer();
}
