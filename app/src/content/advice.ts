import adviceData from './advice.json';
import { adviceSchema, type AdviceEntry } from './adviceSchema';
import { getCanonicalClassName } from './classNames';

const advice = adviceSchema.parse(adviceData);

const generalAdvice: AdviceEntry = {
  status: 'general',
  summary: 'There is no reviewed advice for this result yet.',
  actions: [
    'Retake the photo in even light and include one clear leaf.',
    'Check several leaves and compare with other plant symptoms.',
  ],
  prevention: 'Avoid applying treatments until the issue is identified.',
  caution: 'Ask a local extension service or plant-health professional if symptoms spread.',
  sources: [],
};

const uncertainAdvice: AdviceEntry = {
  status: 'uncertain',
  summary: 'Check these details before deciding what action to take.',
  actions: [
    'Check several leaves and compare with other plant symptoms.',
    'Consider recent changes in watering, weather, or plant care.',
  ],
  prevention: 'Avoid applying treatments based only on this scan.',
  caution: null,
  sources: [],
};

export function getAdvice(className: string, unsure = false): AdviceEntry {
  if (unsure) return uncertainAdvice;
  return advice[getCanonicalClassName(className)] ?? generalAdvice;
}
