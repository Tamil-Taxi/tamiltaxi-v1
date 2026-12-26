import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'driver_screen.dart';
import 'drivers_tab.dart';

enum _Filter {
  all('All'),
  searching('Searching', 'SEARCHING'),
  coming('Driver coming', 'DRIVER_ASSIGNED'),
  running('On trip', 'IN_PROGRESS'),
  noDrivers('No drivers', 'NO_DRIVERS'),
  completed('Completed', 'COMPLETED'),
  cancelled('Cancelled', 'CANCELLED');

  const _Filter(this.label, [this.status]);
  final String label;
  final String? status;
}

class TripsTab extends ConsumerStatefulWidget {
  const TripsTab({super.key});

  @override
  ConsumerState<TripsTab> createState() => _TripsTabState();
}

class _TripsTabState extends ConsumerState<TripsTab> {
  _Filter _filter = _Filter.all;
  String _q = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const TtAppBar(title: 'Trips', showBack: false),
    body: Column(
      children: [
        SearchBox(hint: 'Pickup, drop or trip id', onSearch: (q) => setState(() => _q = q)),
        FilterRow(
          options: _Filter.values,
          selected: _filter,
          labelOf: (f) => f.label,
          onChanged: (f) => setState(() => _filter = f),
        ),
        Expanded(
          child: PagedList<TripInfo>(
            query: (_filter, _q),
            load: (page) => ref.read(staffApiProvider).trips(page, q: _q.isEmpty ? null : _q, status: _filter.status),
            emptyIcon: Symbols.route_rounded,
            emptyText: 'No trips here',
            itemBuilder: (context, trip) => _TripCard(trip: trip),
          ),
        ),
      ],
    ),
  );
}

class _TripCard extends StatelessWidget {
  const _TripCard({required this.trip});
  final TripInfo trip;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return TtCard(
      padding: const EdgeInsets.all(12),
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => TripScreen(id: trip.id))),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(trip.isParcel ? Symbols.package_2_rounded : trip.vehicle.icon, size: 20, color: TtColors.navy700),
              const SizedBox(width: 8),
              Expanded(child: Text('${trip.vehicle.label} · ${formatInr(trip.fare)}', style: t.listTitle)),
              tripPill(trip.status),
            ],
          ),
          const SizedBox(height: 8),
          Text('${trip.pickup} → ${trip.drop}', style: t.bodySmall, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 4),
          Text(
            [
              trip.passenger?.name,
              trip.driver?.name,
              if (trip.createdAt != null) formatWhen(trip.createdAt!),
            ].nonNulls.join(' · '),
            style: t.listMeta,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}

/// One trip: where, how much, when, and both people to call.
class TripScreen extends ConsumerWidget {
  const TripScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final trip = ref.watch(tripInfoProvider(id));
    final d = trip.value;
    final canSeeDriver = ref.watch(staffProvider).value?.can('drivers.view') ?? false;
    return Scaffold(
      appBar: TtAppBar(title: 'Trip', subtitle: d == null ? null : formatRef(d.id)),
      body: d == null
          ? trip.hasError && !trip.isLoading
                ? LoadFailed(error: trip.error!, onRetry: () => ref.invalidate(tripInfoProvider(id)))
                : const LoadingList()
          : RefreshIndicator(
              onRefresh: () => ref
                  .refresh(tripInfoProvider(id).future)
                  .then(
                    (_) {},
                    onError: (Object e) {
                      if (context.mounted) showTtSnack(context, errorText(e));
                    },
                  ),
              child: _content(context, d, canSeeDriver: canSeeDriver),
            ),
    );
  }

  Widget _content(BuildContext context, TripInfo d, {required bool canSeeDriver}) {
    final t = context.type;
    Widget line(String label, String value) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 104,
            child: Text(label, style: t.bodySmall.copyWith(color: TtColors.navy500)),
          ),
          Expanded(child: Text(value, style: t.bodySmallMedium)),
        ],
      ),
    );
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(TtSpacing.gutter),
      children: [
        TtCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(child: Text(formatInr(d.fare), style: t.h1)),
                  tripPill(d.status),
                ],
              ),
              const SizedBox(height: 8),
              line('Vehicle', '${d.vehicle.label}${d.isParcel ? ' (parcel)' : ''}'),
              line('Pickup', d.pickup),
              line('Drop', d.drop),
              if (d.distanceKm != null) line('Distance', formatKm(d.distanceKm!)),
              if (d.createdAt != null) line('Booked', formatWhen(d.createdAt!)),
              if (d.scheduledAt != null) line('For', formatWhen(d.scheduledAt!)),
              if (d.endedAt != null) line('Ended', formatWhen(d.endedAt!)),
              if (d.cancelledAt != null)
                line(
                  'Cancelled',
                  [
                    formatWhen(d.cancelledAt!),
                    if (d.cancelledBy != null) 'by ${d.cancelledBy!.toLowerCase()}',
                    ?d.cancelReason,
                  ].join(' · '),
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (d.passenger != null)
          TtCard(
            child: PersonRow(label: 'Rider', person: d.passenger!),
          ),
        const SizedBox(height: 12),
        if (d.driver != null)
          TtCard(
            child: PersonRow(
              label: 'Driver · ${d.driverPlate}',
              person: d.driver!,
              onTap: canSeeDriver && d.driverId != null
                  ? () => Navigator.of(
                      context,
                    ).push(MaterialPageRoute<void>(builder: (_) => DriverScreen(id: d.driverId!)))
                  : null,
            ),
          ),
      ],
    );
  }
}
