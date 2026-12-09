import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScentTutorialSeen, saveScentTutorialSeen } from './storage.ts';

const KEY = 'brain-training:v12:scentTutorialSeen';

function withStore(run: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { localStorage?: unknown };
  const before = g.localStorage;
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  try {
    run(store);
  } finally {
    g.localStorage = before;
  }
}

test('the scent tutorial flag round-trips and starts unseen', () => {
  withStore(() => {
    assert.equal(loadScentTutorialSeen(), false);
    saveScentTutorialSeen(true);
    assert.equal(loadScentTutorialSeen(), true);
    saveScentTutorialSeen(false);
    assert.equal(loadScentTutorialSeen(), false);
  });
});

test('a malformed scent tutorial flag reads as not seen', () => {
  withStore((store) => {
    for (const bad of ['"true"', '"yes"', '1', '0', '{"seen":true}', '[true]', '{broken', 'null', 'false', '']) {
      store.set(KEY, bad);
      assert.equal(loadScentTutorialSeen(), false, bad);
    }
  });
});
