import type { PrismaService } from '../../core/prisma/prisma.service.js';
import type { KycDocType, KycStatus } from '../../generated/prisma/enums.js';
import type { PushService } from './push.service.js';
import { isReadyForReview, StaffNotifierService, type UploadState } from './staff-notifier.service.js';

const docs = (all: Partial<Record<KycDocType, KycStatus>>) => Object.entries(all).map(([type, status]) => ({ type: type as KycDocType, status }));
const complete: UploadState = {
  appVersion: '0.1.6',
  photoFile: null,
  pendingPhotoFile: 'p.jpg',
  documents: docs({ VEHICLE_RC: 'UNDER_REVIEW', INSURANCE: 'UNDER_REVIEW', DRIVING_LICENCE: 'UNDER_REVIEW', AADHAAR: 'UNDER_REVIEW' }),
};

function setup(driver: unknown, ticket: unknown = null) {
  const toUser = vi.fn();
  const admins = [
    { id: 'owner', adminLevel: 'OWNER', staffRole: null },
    { id: 'verifier', adminLevel: 'SUPPORT', staffRole: { permissions: ['drivers.manage'] } },
    { id: 'support', adminLevel: 'SUPPORT', staffRole: { permissions: ['support.view'] } },
    { id: 'none', adminLevel: 'SUPPORT', staffRole: null },
  ];
  const prisma = {
    driver: { findUnique: vi.fn(() => Promise.resolve(driver)) },
    supportTicket: { findUnique: vi.fn(() => Promise.resolve(ticket)) },
    user: { findMany: vi.fn(() => Promise.resolve(admins)) },
  } as unknown as PrismaService;
  return { staff: new StaffNotifierService({ toUser } as unknown as PushService, prisma), toUser };
}

describe('isReadyForReview', () => {
  it('waits for the last upload of a new driver', () => {
    expect(isReadyForReview(complete)).toBe(true);
    expect(isReadyForReview({ ...complete, pendingPhotoFile: null })).toBe(false);
    expect(isReadyForReview({ ...complete, documents: complete.documents.slice(0, 3) })).toBe(false);
  });

  it('is false while a rejected document is still to be sent again, and when nothing waits', () => {
    const rejected = docs({ VEHICLE_RC: 'REJECTED', INSURANCE: 'UNDER_REVIEW', DRIVING_LICENCE: 'VERIFIED', AADHAAR: 'VERIFIED' });
    expect(isReadyForReview({ ...complete, documents: rejected })).toBe(false);
    const verified = docs({ VEHICLE_RC: 'VERIFIED', INSURANCE: 'VERIFIED', DRIVING_LICENCE: 'VERIFIED', AADHAAR: 'VERIFIED' });
    expect(isReadyForReview({ ...complete, documents: verified, photoFile: 'p.jpg', pendingPhotoFile: null })).toBe(false);
  });

  it('asks older apps only for the RC and insurance', () => {
    expect(isReadyForReview({ appVersion: null, photoFile: null, pendingPhotoFile: null, documents: docs({ VEHICLE_RC: 'UNDER_REVIEW', INSURANCE: 'VERIFIED' }) })).toBe(true);
  });
});

describe('StaffNotifierService', () => {
  it('tells owners and staff who may see drivers', async () => {
    const { staff, toUser } = setup({ ...complete, vehicleModel: 'Dzire', plate: 'TN 37 AB 1234', user: { name: 'Kumar' } });
    await staff.onDriverUploaded({ driverId: 'd1' });
    expect(toUser.mock.calls.map((c) => c[0])).toEqual(['owner', 'verifier']);
    expect(toUser).toHaveBeenCalledWith('owner', 'ADMIN', expect.objectContaining({ title: 'Documents to verify: Kumar', data: { type: 'review', driverId: 'd1' } }));
  });

  it('sends a new ticket to staff who may see support', async () => {
    const { staff, toUser } = setup(null, { topic: 'Lost item', description: 'My bag', user: { name: null } });
    await staff.onTicketCreated({ ticketId: 't1' });
    expect(toUser.mock.calls.map((c) => c[0])).toEqual(['owner', 'support']);
    expect(toUser).toHaveBeenCalledWith('support', 'ADMIN', expect.objectContaining({ body: 'A user: My bag' }));
  });
});
