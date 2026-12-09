import { getScanChatContext } from './scanChatContext';

describe('scan chat context', () => {
  it('creates a disease-specific prompt and crop filter from a scan', () => {
    expect(getScanChatContext('Apple___Apple_scab', false)).toEqual({
      prompt:
        'My plant scan identified Apple · Apple scab. Can you explain this result and suggest evidence-based next steps from the reference documents?',
      plantFilter: 'Apple',
    });
  });

  it('does not claim a diagnosis for an inconclusive scan', () => {
    expect(getScanChatContext('Tomato___Late_blight', true)).toEqual({
      prompt:
        'My plant scan was inconclusive, with Tomato · Late blight as its top prediction. Can you explain what information the reference documents provide and suggest evidence-based next steps?',
      plantFilter: 'Tomato',
    });
  });

  it('leaves the crop filter empty for unknown plant classes', () => {
    expect(getScanChatContext('unknown__condition', false).plantFilter).toBe('');
  });
});
