import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ShaderChunk, ShaderLib } from 'three';
import { expect, test } from 'vitest';
import { installChunks } from '../src/look/chunks.ts';
import { facts, setEvening } from '../src/look/evening.ts';

test('no shader asks for a second version of itself in the evening', () => {
  const files = execFileSync('git', ['ls-files', 'src'], { encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.ts'));
  expect(files.filter((f) => /FOG_EXP2|FogExp2/.test(readFileSync(f, 'utf8')))).toEqual([]);
});

test('every material with haze is told whether it is evening', () => {
  installChunks(1600);
  setEvening(true);
  expect(facts.z).toBe(1);
  setEvening(false);
  expect(facts.z).toBe(0);
  for (const { uniforms } of Object.values(ShaderLib)) if ('fogColor' in uniforms) expect(uniforms).toHaveProperty('eveningFacts.value', facts);
  for (const chunk of ['common', 'tonemapping_pars_fragment', 'fog_pars_fragment'] as const) expect(ShaderChunk[chunk]).toContain('#define EVENING ');
});
