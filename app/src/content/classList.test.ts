import fs from 'node:fs';
import path from 'node:path';

import adviceData from './advice.json';
import { getAdvice } from './advice';

describe('bundled class list', () => {
  it('matches configs/classes.yml class names', () => {
    const root = path.resolve(process.cwd(), '..');
    const yaml = fs.readFileSync(path.join(root, 'configs/classes.yml'), 'utf8');
    const classSection = yaml.split(/^classes:\s*$/m)[1] ?? '';
    const names = classSection
      .split('\n')
      .filter((line) => line.trimStart().startsWith('- '))
      .map((line) =>
        line
          .trim()
          .replace(/^-\s*/, '')
          .replace(/\s+#.*$/, ''),
      );
    const adviceNames = Object.keys(adviceData);
    for (const name of names) {
      expect(adviceNames).toContain(name);
    }
  });

  it('includes concise, sourced guidance for known classes', () => {
    const advice = Object.values(adviceData);

    expect(advice.length).toBeGreaterThan(0);
    for (const entry of advice) {
      expect(entry.summary).not.toMatch(/TODO|placeholder/i);
      expect(entry.actions.length).toBeGreaterThan(0);
      expect(entry.prevention.trim()).not.toBe('');
      expect(entry.sources.length).toBeGreaterThan(0);
    }
  });
});

describe('scan advice selection', () => {
  it.each([
    ['Apple___Apple_scab', 'apple__apple_scab'],
    ['Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot', 'corn__gray_leaf_spot'],
    ['Tomato___Early_blight', 'tomato__early_blight'],
    ['Tomato___Tomato_Yellow_Leaf_Curl_Virus', 'tomato__yellow_leaf_curl_virus'],
  ] as const)('selects advice for legacy class label %s', (legacyName, classId) => {
    expect(getAdvice(legacyName)).toEqual(adviceData[classId]);
  });

  it('uses general guidance for unknown classes', () => {
    const result = getAdvice('unknown__condition');

    expect(result.status).toBe('general');
    expect(result.actions.length).toBeGreaterThan(0);
    expect(result.summary).not.toMatch(/TODO/i);
  });

  it('does not present condition-specific guidance for uncertain scans', () => {
    const result = getAdvice('tomato__late_blight', true);

    expect(result.status).toBe('uncertain');
    expect(result.summary).not.toContain('late blight');
    expect(result.sources).toHaveLength(0);
  });
});
