import { SETTING_DEFAULTS, type Settings } from '../settings/settings.defaults.js';
import { appConfigOf } from './app-config.controller.js';

const defaults = { ...SETTING_DEFAULTS } as Settings;

describe('appConfigOf', () => {
  it('sets no minimum version by default and links each app to its Play listing', () => {
    const c = appConfigOf(defaults);
    expect(c.apps.passenger).toEqual({ minVersion: '', storeUrl: 'https://play.google.com/store/apps/details?id=com.tamiltaxi.passenger' });
    expect(c.apps.driver).toEqual({ minVersion: '', storeUrl: 'https://play.google.com/store/apps/details?id=com.tamiltaxi.driver' });
    expect(c.scheduledDispatchLeadMin).toBe(30);
  });

  it("sends each app its own minimum, trimmed, and never the latest version (it's for the admin only)", () => {
    const c = appConfigOf({ ...defaults, passengerMinVersion: ' 0.1.4 ', driverMinVersion: '0.1.5', passengerLatestVersion: '0.1.6' });
    expect(c.apps.passenger.minVersion).toBe('0.1.4');
    expect(c.apps.driver.minVersion).toBe('0.1.5');
    expect(JSON.stringify(c)).not.toContain('0.1.6');
  });
});
