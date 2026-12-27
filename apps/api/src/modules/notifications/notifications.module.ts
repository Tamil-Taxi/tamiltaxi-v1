import { Global, Module } from '@nestjs/common';

import { DevicesController } from './devices.controller.js';
import { DriverApprovedMessageService } from './driver-approved-message.service.js';
import { NotifierService } from './notifier.service.js';
import { StaffNotifierService } from './staff-notifier.service.js';
import { PushService } from './push.service.js';

/** Push notifications (FCM) and the WhatsApp greeting to approved drivers. Global so trips, dispatch, chat and admin can notify without import cycles. */
@Global()
@Module({
  controllers: [DevicesController],
  providers: [PushService, NotifierService, StaffNotifierService, DriverApprovedMessageService],
  exports: [PushService, NotifierService],
})
export class NotificationsModule {}
