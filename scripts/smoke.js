// Smoke test for the built package, run against old Node versions in CI.
// Keep this file to syntax and APIs supported by the oldest Node in package.json "engines".
'use strict';
const assert = require('assert');
const pkg = require('../package.json');
const mod = require('../' + pkg.main);
const Semaphore = mod.default;
const State = mod.State;

function main() {
  assert.strictEqual(typeof Semaphore, 'function');
  assert.strictEqual(typeof Semaphore.wrap, 'function');
  assert.strictEqual(State.READY, 'READY');

  const s = new Semaphore();
  assert.strictEqual(s.state, State.PENDING);
  assert.strictEqual(s.isReady(), false);
  setTimeout(s.resolve, 0, 'ok');

  return s
    .then(function (v) {
      assert.strictEqual(v, 'ok');
      assert.strictEqual(s.state, State.READY);
      return Semaphore.wrap(Promise.reject(new Error('boom')));
    })
    .then(
      function () {
        throw new Error('wrap should have rejected');
      },
      function (e) {
        assert.strictEqual(e.message, 'boom');
      }
    )
    .then(function () {
      const r = new Semaphore();
      r.reject('nope');
      r.resolve('ignored');
      assert.strictEqual(r.state, State.FAILED);
      return r.catch(function (reason) {
        assert.strictEqual(reason, 'nope');
      });
    })
    .then(function () {
      const f = new Semaphore();
      let ran = false;
      const p = f.finally(function () {
        ran = true;
      });
      f.resolve(1);
      return p.then(function (v) {
        assert.strictEqual(v, 1);
        assert.strictEqual(ran, true);
      });
    });
}

main().then(
  function () {
    console.log('smoke ok on node ' + process.version);
  },
  function (e) {
    console.error(e);
    process.exit(1);
  }
);
