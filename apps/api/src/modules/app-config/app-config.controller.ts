import { Controller, Get } from '@nestjs/common';

import { Public } from '../../core/auth/public.decorator.js';
import { SettingsService } from '../settings/settings.service.js';
import type { Settings } from '../settings/settings.defaults.js';

/** What one app needs to know about its versions. */
export interface AppRelease {
  /** Versions older than this must be updated before the app can be used ('' = no minimum). */
  minVersion: string;
  /** Where "Update now" goes (the Google Play listing). */
  storeUrl: string;
}

export interface AppConfig {
  supportPhone: string;
  /** A trip booked for later starts looking for a driver this many minutes before its pickup time. */
  scheduledDispatchLeadMin: number;
  /** Per app (older apps ignore this). */
  apps: { passenger: AppRelease; driver: AppRelease };
}

/** The app-config view of the settings (pure, unit-tested). */
export function appConfigOf(s: Settings): AppConfig {
  return {
    supportPhone: s.supportPhone,
    scheduledDispatchLeadMin: s.scheduledDispatchLeadMin,
    apps: {
      passenger: { minVersion: s.passengerMinVersion.trim(), storeUrl: s.passengerStoreUrl.trim() },
      driver: { minVersion: s.driverMinVersion.trim(), storeUrl: s.driverStoreUrl.trim() },
    },
  };
}

/** Public settings both apps read at start-up: support phone, booking lead time, each app's minimum version. */
@Public()
@Controller('app-config')
export class AppConfigController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  async get(): Promise<AppConfig> {
    return appConfigOf(await this.settings.all());
  }
}
