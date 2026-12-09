import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const chunk = readFileSync('public/_next/static/immutable/chunks/3ys55h9_zwb_k.js', 'utf8');
const plain = chunk.match(/function nqPlain\(text\) \{[^\n]+\}/)?.[0];
const highlight = chunk.match(/function nqHighlight\(text,idx\) \{[\s\S]*?\n    \}/)?.[0];
if (!plain || !highlight) throw new Error('Missing migrated note highlighting helpers');
const render = runInNewContext(`${plain}\n${highlight}\nnqHighlight`) as (text: string, index: number) => string;

describe('Displayed note highlights', () => {
  it('never automatically highlights an unmarked sentence', () => {
    const body = '<ul><li>By evaluating light inputs, you are able to determine which materials plants need.</li></ul>';
    expect(render(body, 0)).toBe(body);
    expect(render('Plants use light to produce glucose.', 0)).toBe('Plants use light to produce glucose.');
  });

  it('keeps only the chosen key phrase and preserves section colors', () => {
    const body = '<ul><li>Plants use <mark>chlorophyll</mark> to absorb light.</li><li>Glucose stores energy for later use.</li></ul>';
    expect(render(body, 1)).toBe(body.replace('<mark>', '<mark data-color="blue">'));
  });

  it('completes partial words in saved notes without changing the wording', () => {
    const body = '<ul><li>Use pre<mark>dict</mark>able patterns and <mark>struc</mark>tures to study.</li></ul>';
    expect(render(body, 2)).toBe('<ul><li>Use <mark data-color="green">predictable</mark> patterns and <mark data-color="green">structures</mark> to study.</li></ul>');
  });

  it('joins adjacent highlights inside a single word', () => {
    expect(render('<mark>photo</mark><mark>synthesis</mark> stores energy.', 0)).toBe('<mark data-color="yellow">photosynthesis</mark> stores energy.');
  });
});