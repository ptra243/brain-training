import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { LOOK_KEY, loadLook, opensShelf, saveLook } from './look.ts';

const g = globalThis as { localStorage?: unknown };

afterEach(() => {
  delete g.localStorage;
});

function fakeStorage(data: Record<string, string>) {
  g.localStorage = {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

test('defaults to shelf, and when storage is missing or throws', () => {
  assert.equal(loadLook(), 'shelf');
  fakeStorage({});
  assert.equal(loadLook(), 'shelf');
  g.localStorage = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(loadLook(), 'shelf');
  assert.doesNotThrow(() => saveLook('shelf'));
});

test('saves and reads the choice; junk falls back to shelf', () => {
  const data: Record<string, string> = {};
  fakeStorage(data);
  saveLook('classic');
  assert.equal(data[LOOK_KEY], 'classic');
  assert.equal(loadLook(), 'classic');
  saveLook('shelf');
  assert.equal(data[LOOK_KEY], 'shelf');
  assert.equal(loadLook(), 'shelf');
  data[LOOK_KEY] = 'wat';
  assert.equal(loadLook(), 'shelf');
});

test('which addresses open the shelf', () => {
  assert.equal(opensShelf('', 'shelf'), true);
  assert.equal(opensShelf('', 'classic'), false);
  assert.equal(opensShelf('#shelf', 'classic'), true);
  assert.equal(opensShelf('#shelf/soon', 'classic'), true);
  assert.equal(opensShelf('#dev', 'shelf'), false);
  assert.equal(opensShelf('#other', 'shelf'), false);
  assert.equal(opensShelf('#shelfy', 'shelf'), false);
});
