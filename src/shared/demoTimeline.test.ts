import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUDGE_DEMO_STEPS,
  TOTAL_DEMO_STEPS,
  computeStepProgressPct,
  getTotalDemoDwellSeconds,
} from './demoTimeline';

test('JUDGE_DEMO_STEPS defines exact 12 slow-paced presentation steps', () => {
  assert.equal(TOTAL_DEMO_STEPS, 12);
  assert.deepEqual(
    JUDGE_DEMO_STEPS.map((s) => s.durationMs / 1000),
    [8, 8, 9, 9, 12, 8, 12, 10, 10, 14, 14, 15]
  );
  assert.equal(getTotalDemoDwellSeconds(), 129);

  JUDGE_DEMO_STEPS.forEach((step, idx) => {
    assert.equal(step.stepNumber, idx + 1);
    assert.ok(step.caption.startsWith(`${idx + 1}/12:`));
    assert.ok(step.durationMs >= 8000 && step.durationMs <= 15000);
  });
});

test('computeStepProgressPct stays clamped within [0, 100]', () => {
  assert.equal(computeStepProgressPct(1, 0), 0);
  assert.equal(computeStepProgressPct(6, 1), 50);
  assert.equal(computeStepProgressPct(12, 1), 100);
  assert.equal(computeStepProgressPct(0, -1), 0);
  assert.equal(computeStepProgressPct(99, 5), 100);
});
