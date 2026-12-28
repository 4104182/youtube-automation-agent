const assert = require('node:assert/strict');
const { DailyAutomation } = require('../../schedules/daily-automation');

module.exports = async function schedulerLifecycle() {
  const scheduler = new DailyAutomation({}, { getAllRows: async () => [] });
  await scheduler.pauseAutomation();
  try {
    await scheduler.initialize();
    const timers = [...scheduler.scheduledTasks.values()];
    const monitor = scheduler.healthCheckInterval;
    assert.equal(timers.length, 8);
    await scheduler.initialize();
    assert.equal(scheduler.healthCheckInterval, monitor);
    assert.deepEqual([...scheduler.scheduledTasks.values()], timers);
    const status = await scheduler.getAutomationStatus();
    assert.equal(status.enabled, false);
    assert.ok(status.scheduledTasks.every(task => task.running === true));
    const health = await scheduler.performHealthCheck();
    assert.equal(scheduler.calculateHealthScore(health), 100);
    timers[0].stop();
    assert.equal((await scheduler.getAutomationStatus()).scheduledTasks[0].running, false);
    await scheduler.stopAutomation();
    assert.ok(timers.every(task => task.getStatus() === 'destroyed'));
    assert.equal(scheduler.healthCheckInterval, null);
    assert.equal(scheduler.scheduledTasks.size, 0);
  } finally {
    await scheduler.stopAutomation();
  }
};
