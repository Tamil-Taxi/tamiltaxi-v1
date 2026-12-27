import { Logger } from '@nestjs/common';

import type { Env } from '../../core/config/env.js';
import type { PrismaService } from '../../core/prisma/prisma.service.js';
import type { WatxClient } from '../../core/whatsapp/watx.client.js';
import type { SettingsService } from '../settings/settings.service.js';
import { DriverApprovedMessageService, firstName } from './driver-approved-message.service.js';

function setup({ claimed = 1, isOn = true, isEnabled = true, name = 'Anbu R' as string | null } = {}) {
  const prisma = {
    driver: {
      updateMany: vi.fn().mockResolvedValue({ count: claimed }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ user: { phone: '+919000000021', name } }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const watx = { isEnabled, sendTemplate: vi.fn().mockResolvedValue(undefined) };
  const service = new DriverApprovedMessageService(
    prisma as unknown as PrismaService,
    { get: async () => isOn } as unknown as SettingsService,
    watx as unknown as WatxClient,
    { reviewPhones: ['+919000000009'] } as unknown as Env,
  );
  return { prisma, watx, service };
}

describe('DriverApprovedMessageService', () => {
  beforeEach(() => void vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('greets an approved driver by first name, in Tamil, with the picture', async () => {
    const { prisma, watx, service } = setup();
    await service.onDriverApproved({ driverId: 'd1' });
    expect(watx.sendTemplate).toHaveBeenCalledExactlyOnceWith('+919000000021', 'driver_account_approved', ['Anbu'], {
      language: 'ta',
      headerMediaUrl: expect.stringMatching(/^https:.*driver-approved\.jpg$/),
    });
    expect(prisma.driver.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'd1', status: 'APPROVED', approvedMessageAt: null, user: { isBlocked: false, deletedAt: null, phone: { notIn: ['+919000000009'] } } },
    });
    expect(prisma.driver.update).not.toHaveBeenCalled();
  });

  it('sends nothing when it was already sent, is switched off, or WhatsApp is not set up', async () => {
    for (const options of [{ claimed: 0 }, { isOn: false }, { isEnabled: false }]) {
      const { watx, service } = setup(options);
      await service.onDriverApproved({ driverId: 'd1' });
      expect(watx.sendTemplate).not.toHaveBeenCalled();
    }
  });

  it('a refused message can be sent again later', async () => {
    const { prisma, watx, service } = setup();
    watx.sendTemplate.mockRejectedValue(new Error('refused'));
    expect(await service.send('d1')).toBe(false);
    expect(prisma.driver.update).toHaveBeenCalledWith({ where: { id: 'd1' }, data: { approvedMessageAt: null } });
  });

  it('a bulk approval sends one at a time', async () => {
    const { watx, service } = setup();
    let open = 0;
    let most = 0;
    watx.sendTemplate.mockImplementation(async () => {
      most = Math.max(most, ++open);
      await new Promise((done) => setTimeout(done, 2));
      open--;
    });
    await Promise.all(['d1', 'd2', 'd3'].map((driverId) => service.onDriverApproved({ driverId })));
    expect(watx.sendTemplate).toHaveBeenCalledTimes(3);
    expect(most).toBe(1);
  });

  it('never leaves the name blank', () => {
    expect([firstName('  Selvi R '), firstName(''), firstName(null)]).toEqual(['Selvi', 'Driver', 'Driver']);
  });
});
