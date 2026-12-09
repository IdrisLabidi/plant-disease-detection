import { getCanonicalClassName, getClassDisplayName } from '@/content/classNames';

import { PLANT_FILTER_OPTIONS } from './schemas';

export function getScanChatContext(className: string, unsure: boolean) {
  const canonicalClassName = getCanonicalClassName(className);
  const plantPrefix = canonicalClassName.split('__', 1)[0].toLowerCase();
  const plantFilter =
    PLANT_FILTER_OPTIONS.find((option) => option.value?.toLowerCase() === plantPrefix)?.value ?? '';
  const diagnosis = getClassDisplayName(className);

  return {
    prompt: unsure
      ? `My plant scan was inconclusive, with ${diagnosis} as its top prediction. Can you explain what information the reference documents provide and suggest evidence-based next steps?`
      : `My plant scan identified ${diagnosis}. Can you explain this result and suggest evidence-based next steps from the reference documents?`,
    plantFilter,
  };
}
