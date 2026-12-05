import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLobbyAlerts} from './lobby-alert-v1061.mjs';

test('repeated lobby snapshots do not sound again, but new invitations do', () => {
  let count = 0;
  const alerts = createLobbyAlerts(() => { count++; return true; });
  alerts.update(['a']); alerts.update(['a']); alerts.update([]); alerts.update(['a']);
  assert.equal(count, 1);
  alerts.update(['a','b']); alerts.update(['b']);
  assert.equal(count, 2);
});

test('waiting for a gesture does not sound for invitations that are already gone', () => {
  let ready = false, count = 0;
  const alerts = createLobbyAlerts(() => { if (ready) count++; return ready; });
  alerts.update(['expired','pending']);
  alerts.update(['pending']);
  ready = true;
  alerts.flush(); alerts.flush();
  assert.equal(count, 1);
  ready = false; alerts.update(['another']); alerts.update([]);
  ready = true; alerts.flush();
  assert.equal(count, 1);
});
