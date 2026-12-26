import { Module } from '@nestjs/common';

import { DriversModule } from '../drivers/drivers.module.js';
import { DriverOperatorController, OperatorsController } from './operators.controller.js';
import { OperatorsService } from './operators.service.js';

/** Tamil Taxi Operator: car owners, the drivers they invite and those drivers' accounts. */
@Module({
  imports: [DriversModule],
  controllers: [OperatorsController, DriverOperatorController],
  providers: [OperatorsService],
})
export class OperatorsModule {}
