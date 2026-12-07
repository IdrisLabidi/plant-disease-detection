import { parseInlineMarkdown, parseMarkdownBlocks } from './markdown';

describe('parseInlineMarkdown', () => {
  it('parses bold, italic, bold-italic, strike, code, and links', () => {
    const nodes = parseInlineMarkdown(
      '**Recognition:** Use *clean* ***shears***, avoid ~~delay~~, see `Apple_black-rot_1.pdf` or [guide](https://example.com/guide).',
    );

    expect(nodes).toEqual([
      { type: 'bold', children: [{ type: 'text', text: 'Recognition:' }] },
      { type: 'text', text: ' Use ' },
      { type: 'italic', children: [{ type: 'text', text: 'clean' }] },
      { type: 'text', text: ' ' },
      { type: 'boldItalic', children: [{ type: 'text', text: 'shears' }] },
      { type: 'text', text: ', avoid ' },
      { type: 'strike', children: [{ type: 'text', text: 'delay' }] },
      { type: 'text', text: ', see ' },
      { type: 'code', text: 'Apple_black-rot_1.pdf' },
      { type: 'text', text: ' or ' },
      { type: 'link', label: [{ type: 'text', text: 'guide' }], url: 'https://example.com/guide' },
      { type: 'text', text: '.' },
    ]);
  });

  it('preserves snake_case filenames and identifiers without italicizing underscores', () => {
    const nodes = parseInlineMarkdown(
      'Source Apple_black-rot_1.pdf and class apple__black_rot with _emphasis_ here.',
    );

    expect(nodes).toEqual([
      {
        type: 'text',
        text: 'Source Apple_black-rot_1.pdf and class apple__black_rot with ',
      },
      { type: 'italic', children: [{ type: 'text', text: 'emphasis' }] },
      { type: 'text', text: ' here.' },
    ]);
  });

  it('handles incomplete streaming delimiters and escaped characters safely', () => {
    expect(parseInlineMarkdown('**Recognition')).toEqual([
      { type: 'text', text: '**Recognition' },
    ]);
    expect(parseInlineMarkdown('\\*not italic\\*')).toEqual([
      { type: 'text', text: '*not italic*' },
    ]);
  });
});

describe('parseMarkdownBlocks', () => {
  it('parses headings, lists, blockquotes, tables, hr, and unclosed code fences', () => {
    const blocks = parseMarkdownBlocks(
      [
        '## Apple Black Rot',
        '',
        '**Recognition:** Look for dark rings.',
        '',
        '- Prune dead wood',
        '  - [x] Remove mummified fruit',
        '1. Apply preventive spray',
        '',
        '> Note: Consult local extension guidance.',
        '',
        '| Symptom | Action |',
        '| --- | --- |',
        '| Frog-eye spot | Prune |',
        '',
        '---',
        '',
        '```txt',
        'partial streaming block',
      ].join('\n'),
    );

    expect(blocks[0]).toMatchObject({ type: 'heading', level: 2 });
    expect(blocks[1]).toMatchObject({ type: 'paragraph' });
    expect(blocks[2]).toMatchObject({
      type: 'list',
      items: [
        { ordered: false, marker: '•', indent: 0 },
        { ordered: false, indent: 1, checked: true },
        { ordered: true, marker: '1.', indent: 0 },
      ],
    });
    expect(blocks[3]).toMatchObject({ type: 'blockquote' });
    expect(blocks[4]).toMatchObject({ type: 'table' });
    expect(blocks[5]).toEqual({ type: 'hr' });
    expect(blocks[6]).toEqual({
      type: 'code',
      language: 'txt',
      code: 'partial streaming block',
    });
  });
});
