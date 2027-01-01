import { Body, Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, Patch, Post, Query, UseInterceptors } from '@nestjs/common';

import type { AuthUser } from '../../core/auth/auth-user.js';
import { CurrentUser } from '../../core/auth/current-user.decorator.js';
import { Roles } from '../../core/auth/roles.decorator.js';
import { Needs } from '../../core/auth/permissions.js';
import type { Driver, DriverBlock, KycDocument, SupportTicket, Trip, User } from '../../generated/prisma/client.js';
import { KycDocType, Role, type TripStatus } from '../../generated/prisma/enums.js';
import { DriverEarningsService, type Earnings } from '../drivers/driver-earnings.service.js';
import { EarningsQueryDto } from '../drivers/dto/earnings-query.dto.js';
import { SettingsService } from '../settings/settings.service.js';
import { DriverBlocksService } from '../trips/driver-blocks.service.js';
import { DriverOfferStatsService } from '../trips/driver-offer-stats.service.js';
import { driverOfferStats, type DriverOfferStats } from '../trips/driver-rank.js';
import { AdminApprovalsService, type ApprovalsPage } from './admin-approvals.service.js';
import { AdminDispatchService, type NearbyDriverView } from './admin-dispatch.service.js';
import { AdminPeopleService } from './admin-people.service.js';
import { AdminSearchService, type SearchResults } from './admin-search.service.js';
import { AdminStatsService } from './admin-stats.service.js';
import { AdminService } from './admin.service.js';
import type { AdminStats, Paged } from './admin.types.js';
import { AuditInterceptor } from './audit.interceptor.js';
import type { DispatchLogView } from './dispatch-log-view.js';
import type { DriverRequestsPage } from './driver-requests.js';
import { ApprovalsQueryDto, ApproveDriversDto } from './dto/approvals.dto.js';
import { DocumentReviewDto } from './dto/document-review.dto.js';
import { AdminDriverProfileDto } from './dto/people.dto.js';
import { DriverRequestsQueryDto } from './dto/driver-requests-query.dto.js';
import { DriverStatusDto } from './dto/driver-status.dto.js';
import { ListQueryDto } from './dto/list-query.dto.js';
import { NearbyDriversQueryDto } from './dto/nearby-drivers-query.dto.js';
import { TicketStatusDto } from './dto/ticket-status.dto.js';
import { TripOfferDto } from './dto/trip-offer.dto.js';
import { TripReviewDto } from './dto/trip-review.dto.js';

/** Admin panel API. Sign in with a phone listed in ADMIN_PHONES. */
@Roles(Role.ADMIN)
@UseInterceptors(AuditInterceptor)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly statsService: AdminStatsService,
    private readonly blocks: DriverBlocksService,
    private readonly offerStats: DriverOfferStatsService,
    private readonly settings: SettingsService,
    private readonly approvals: AdminApprovalsService,
    private readonly people: AdminPeopleService,
    private readonly searcher: AdminSearchService,
    private readonly dispatch: AdminDispatchService,
    private readonly earnings: DriverEarningsService,
  ) {}

  @Get('stats')
  stats(): Promise<AdminStats> {
    return this.statsService.stats();
  }

  /** Global search (Ctrl+K in the panel): up to 5 drivers, people without a driver profile and trips. ?q ≥ 2 chars. */
  @Get('search')
  search(@Query('q') q?: string): Promise<SearchResults> {
    return this.searcher.search(q);
  }

  /** ?status&vehicle&online&gender&q&sort=newest|oldest|rating|trips|name, plus `counts` per status (the other filters applied). */
  @Get('drivers')
  @Needs('drivers.view')
  drivers(@Query() q: ListQueryDto): ReturnType<AdminService['drivers']> {
    return this.admin.drivers(q);
  }

  /** Vehicles: ?q (plate, make, model, driver or owner name) &vehicle&fuel&driven=true|false, with the driven counts. */
  @Get('vehicles')
  @Needs('drivers.view')
  vehicles(@Query() q: ListQueryDto): ReturnType<AdminService['vehicles']> {
    return this.admin.vehicles(q);
  }

  /** Approvals queue: ?stage=ready (default) | documents | identity | driver | photos, with counts per stage. */
  @Get('approvals')
  @Needs('drivers.view')
  approvalQueue(@Query() q: ApprovalsQueryDto): Promise<ApprovalsPage> {
    return this.approvals.list(q);
  }

  /** Approves several ready drivers (pending, every check done); the others come back in `skipped`. */
  @Post('drivers/approve')
  @Needs('drivers.manage')
  @HttpCode(200)
  approveDrivers(@Body() body: ApproveDriversDto, @CurrentUser() user: AuthUser): Promise<{ approved: string[]; skipped: { id: string; reason: string }[] }> {
    return this.approvals.approveMany(body.ids, user.userId);
  }

  @Get('drivers/:id')
  @Needs('drivers.view')
  driver(@Param('id') id: string): ReturnType<AdminService['driver']> {
    return this.admin.driver(id);
  }

  /** The driver's offers over 7 days (offered, accepted, declined, ignored, cancelled after accepting), used in ranking. */
  @Get('drivers/:id/offer-stats')
  @Needs('drivers.view')
  async driverOfferStats(@Param('id') id: string): Promise<DriverOfferStats> {
    const [stats, s] = await Promise.all([this.offerStats.forDriver(id), this.settings.all()]);
    return driverOfferStats(stats, s);
  }

  /**
   * Every request the driver was sent and what became of it, from the dispatch log: ?period=today|week|month (default)|all,
   * ?show=all (default)|accepted|completed|cancelled|declined|ignored|closed|released|skipped, ?page, with counts per `show`.
   */
  @Get('drivers/:id/requests')
  @Needs('drivers.view')
  driverRequests(@Param('id') id: string, @Query() q: DriverRequestsQueryDto): Promise<DriverRequestsPage> {
    return this.dispatch.driverRequests(id, q);
  }

  /** The driver's earnings as their app shows them (D-23): ?period=today (default) | week | month. */
  @Get('drivers/:id/earnings')
  @Needs('drivers.view')
  driverEarnings(@Param('id') id: string, @Query() q: EarningsQueryDto): Promise<Earnings> {
    return this.earnings.summary(id, q.period ?? 'today');
  }

  /** Ends the driver's current cancellation pause now (audit logged). 409 when they aren't paused. */
  @Post('drivers/:id/lift-block')
  @Needs('drivers.manage')
  liftBlock(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<DriverBlock> {
    return this.blocks.lift(id, user.userId);
  }

  @Patch('drivers/:id')
  @Needs('drivers.manage')
  setDriverStatus(@Param('id') id: string, @Body() body: DriverStatusDto): Promise<Driver> {
    return this.admin.setDriverStatus(id, body.status, body.reason);
  }

  /** Fix the driver's vehicle / payout details (vehicle kind only while offline; plate must be unique → 409). */
  @Patch('drivers/:id/profile')
  @Needs('drivers.manage')
  updateDriverProfile(@Param('id') id: string, @Body() body: AdminDriverProfileDto): Promise<Driver> {
    return this.people.updateDriverProfile(id, body);
  }

  /** Takes an online driver offline now. 409 when already offline. */
  @Post('drivers/:id/offline')
  @Needs('drivers.manage')
  @HttpCode(200)
  takeOffline(@Param('id') id: string): Promise<Driver> {
    return this.people.takeOffline(id);
  }

  @Post('drivers/:id/documents/:type')
  @Needs('drivers.manage')
  reviewDocument(
    @Param('id') id: string,
    @Param('type', new ParseEnumPipe(KycDocType)) type: KycDocType,
    @Body() body: DocumentReviewDto,
  ): Promise<KycDocument[]> {
    return this.admin.reviewDocument({ driverId: id, type, ...body });
  }

  @Get('trips')
  @Needs('trips.view')
  trips(@Query() q: ListQueryDto): Promise<Paged<Omit<Trip, 'pathPolyline' | 'routePolyline'>>> {
    return this.admin.trips(q);
  }

  @Get('trips/:id')
  @Needs('trips.view')
  trip(@Param('id') id: string): Promise<Trip> {
    return this.admin.trip(id);
  }

  /** "Who got this ride": every search round and every driver offered the trip (or skipped), oldest first, with a summary. */
  @Get('trips/:id/dispatch')
  @Needs('trips.view')
  tripDispatch(@Param('id') id: string): Promise<DispatchLogView> {
    return this.dispatch.log(id);
  }

  /**
   * Drivers near a searching or scheduled trip's pickup, nearest first, and whether it can be offered to each (other
   * trips: []); with ?q= the drivers matching that name, phone or plate instead, however far. Names, phones and where drivers were last seen: needs drivers.view (the trip page itself needs trips.view).
   */
  @Get('trips/:id/nearby-drivers')
  @Needs('drivers.view')
  tripNearbyDrivers(@Param('id') id: string, @Query() { q }: NearbyDriversQueryDto): Promise<NearbyDriverView[]> {
    return this.dispatch.nearbyDrivers(id, q?.trim());
  }

  /**
   * Offers a searching trip to one driver by hand (audit logged). 409 when the trip isn't searching or the driver can't
   * take it now (offline, busy, already has it, dropped it), 400 when they can't take it at all.
   */
  @Post('trips/:id/offer')
  @Needs('trips.manage')
  @HttpCode(200)
  offerTrip(@Param('id') id: string, @Body() body: TripOfferDto, @CurrentUser() user: AuthUser): Promise<{ driverId: string; expiresInSeconds: number }> {
    return this.dispatch.offer(id, body.driverId, user.userId);
  }

  /**
   * Gives the trip to a driver without a request, agreed by phone (audit logged): at once when it is searching, at its
   * time when booked for later. 409 / 400 with the reason when the trip or the driver can't.
   */
  @Post('trips/:id/assign')
  @Needs('trips.manage')
  @HttpCode(200)
  assignTrip(@Param('id') id: string, @Body() body: TripOfferDto, @CurrentUser() user: AuthUser): Promise<{ status: TripStatus }> {
    return this.dispatch.assign(id, body.driverId, user.userId);
  }

  /** Takes the assigned driver off a trip booked for later (409 once it has started). */
  @Delete('trips/:id/assign')
  @Needs('trips.manage')
  @HttpCode(204)
  unassignTrip(@Param('id') id: string): Promise<void> {
    return this.dispatch.unassign(id);
  }

  /** Clears (or sets) the needs-review flag; a note is added to the review note. */
  @Patch('trips/:id/review')
  @Needs('trips.manage')
  reviewTrip(@Param('id') id: string, @Body() body: TripReviewDto): Promise<Trip> {
    return this.admin.reviewTrip(id, body);
  }

  @Get('passengers')
  @Needs('riders.view')
  passengers(@Query() q: ListQueryDto): Promise<Paged<User>> {
    return this.admin.passengers(q);
  }

  @Get('tickets')
  @Needs('support.view')
  tickets(@Query() q: ListQueryDto): Promise<Paged<SupportTicket>> {
    return this.admin.tickets(q);
  }

  @Patch('tickets/:id')
  @Needs('support.manage')
  setTicketStatus(@Param('id') id: string, @Body() body: TicketStatusDto): Promise<SupportTicket> {
    return this.admin.setTicketStatus(id, body.status, body.message);
  }
}
