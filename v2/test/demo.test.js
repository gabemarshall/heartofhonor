import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, CROWD, REEL, Act } from '../src/demo.js';

for (const spec of [...ACTS, ...REEL, ...CROWD].filter((a) => a.expect)) {
  test(`demo act shows what it says: ${spec.title || 'bot duel'}`, () => {
    const act = new Act(spec);
    const seen = [];
    for (let ins = act.next(); ins; ins = act.next()) seen.push(...act.duel.step(...ins).map((e) => e.type));
    assert.ok(!spec.never || !seen.includes(spec.never), `${spec.never} should not happen`);
    let from = 0;
    if (spec.bots) for (const type of spec.expect) assert.ok(seen.includes(type), `${type} missing: ${seen}`);
    else for (const type of spec.expect) {
      from = seen.indexOf(type, from) + 1;
      assert.ok(from > 0, `${type} missing or out of order: ${seen}`);
    }
  });
}
