import { Module } from '@nestjs/common';

import { AdminPromosController } from './admin-promos.controller.js';
import { DriverPopupsController, PromosController } from './promos.controller.js';
import { PromosService } from './promos.service.js';

/** The rider app's splash and Home banners, popups in both apps, and the admin pages that manage them (6j). */
@Module({ controllers: [PromosController, DriverPopupsController, AdminPromosController], providers: [PromosService] })
export class PromosModule {}
