import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';

void openDriver(BuildContext context, DriverLink link, {Period period = Period.today}) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => DriverScreen(link: link, period: period),
  ),
);

/// One driver: contact, accounts and trips of a period (without the customers), documents, and taking them off the list.
class DriverScreen extends ConsumerStatefulWidget {
  const DriverScreen({super.key, required this.link, required this.period});
  final DriverLink link;
  final Period period;

  @override
  ConsumerState<DriverScreen> createState() => _DriverScreenState();
}

class _DriverScreenState extends ConsumerState<DriverScreen> {
  late Period _period = widget.period;

  Future<void> _remove() async {
    final name = nameOf(widget.link);
    final isSure = await showTtConfirm(
      context,
      title: 'Remove $name?',
      message: 'You no longer see their trips and documents. They keep driving with Tamil Taxi on their own account.',
      confirmLabel: 'Remove',
      cancelLabel: 'Keep',
      destructive: true,
    );
    if (!isSure || !mounted) return;
    final isDone = await runAction(
      context,
      ref,
      () => ref.read(operatorApiProvider).remove(widget.link.id),
      done: '$name removed',
    );
    if (isDone && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    // The latest of the tabs' list; what was tapped stays when they are gone from it (they left meanwhile).
    final links = ref.watch(linksProvider(Period.today)).value ?? const [];
    final link = links.where((l) => l.id == widget.link.id && l.driver != null).firstOrNull ?? widget.link;
    final d = link.driver!;
    final key = (driverId: d.id, period: _period);
    final accounts = ref.watch(accountsProvider(key));
    return Scaffold(
      appBar: TtAppBar(title: nameOf(link)),
      body: RefreshList(
        children: [
          TtCard(
            child: Column(
              children: [
                Row(
                  children: [
                    TtAvatar(initials: initialsOf(d.name), size: 56),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(showPhone(link.phone), style: t.bodySmallMedium),
                          const SizedBox(height: 6),
                          Wrap(spacing: 8, runSpacing: 4, children: [statePill(d)]),
                        ],
                      ),
                    ),
                    ContactButtons(phone: link.phone),
                  ],
                ),
                const Divider(height: TtSpacing.xl),
                Row(
                  children: [
                    Flexible(
                      child: FittedBox(
                        child: NumberPlate(plate: d.plate, vehicle: d.vehicle),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(d.vehicleModel, style: t.listMeta, maxLines: 1, overflow: TextOverflow.ellipsis),
                    ),
                    const Icon(Symbols.star_rounded, fill: 1, size: 18, color: TtColors.warning),
                    Text(d.rating.toStringAsFixed(1), style: t.bodySmallMedium),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: TtSpacing.l),
          TtSegmented<Period>(
            options: Period.values,
            labelOf: (p) => p.label,
            selected: _period,
            compact: true,
            onChanged: (p) => setState(() => _period = p),
          ),
          const SizedBox(height: 12),
          if (accounts.hasValue)
            ..._accounts(context, accounts.requireValue)
          else if (accounts.hasError)
            LoadFailed(error: accounts.error!, onRetry: () => ref.invalidate(accountsProvider(key)))
          else
            const Padding(
              padding: EdgeInsets.all(TtSpacing.xxl),
              child: Center(child: CircularProgressIndicator()),
            ),
          const SizedBox(height: TtSpacing.xl),
          Text('Documents', style: t.h2),
          const SizedBox(height: TtSpacing.m),
          TtCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                for (final (i, doc) in d.documents.indexed) ...[
                  if (i > 0) const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(doc.label, style: t.listTitle),
                              if (doc.expiresOn != null)
                                Text('Valid until ${formatDate(doc.expiresOn!)}', style: t.listMeta),
                            ],
                          ),
                        ),
                        _documentPill(doc),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: TtSpacing.xl),
          TtButton.secondary(label: 'Remove driver', onPressed: _remove),
        ],
      ),
    );
  }

  static StatusPill _documentPill(DriverDocument doc) {
    final now = DateTime.now();
    if (doc.expiresOn?.isBefore(DateTime(now.year, now.month, now.day)) ?? false) {
      return const StatusPill(StatusKind.expired);
    }
    return switch (doc.status) {
      'VERIFIED' => const StatusPill(StatusKind.verified),
      'REJECTED' => const StatusPill(StatusKind.rejected),
      'UNDER_REVIEW' => const StatusPill(StatusKind.pending, label: 'Under review'),
      _ => const StatusPill(StatusKind.offline, label: 'Missing'),
    };
  }

  List<Widget> _accounts(BuildContext context, DriverAccounts a) {
    final t = context.type;
    return [
      TtCard(
        child: Figures(
          items: [
            (value: formatInr(a.total), label: 'Fares'),
            (value: formatCount(a.rides), label: 'Trips'),
            (value: hoursText(a.onlineHours), label: 'Online'),
          ],
        ),
      ),
      if (_period != Period.today && a.total > 0) ...[const SizedBox(height: 12), _Bars(bars: a.bars)],
      const SizedBox(height: TtSpacing.xl),
      Text('Trips', style: t.h2),
      const SizedBox(height: TtSpacing.m),
      if (a.trips.isEmpty)
        Text('No trips in this time.', style: t.bodySmall.copyWith(color: TtColors.navy500))
      else
        TtCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (final (i, trip) in a.trips.indexed) ...[if (i > 0) const Divider(height: 1), _TripRow(trip: trip)],
            ],
          ),
        ),
    ];
  }
}

/// Fares per day or week, as plain bars.
class _Bars extends StatelessWidget {
  const _Bars({required this.bars});
  final List<({String label, int amount, int rides})> bars;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final max = bars.fold(1, (m, b) => b.amount > m ? b.amount : m);
    return TtCard(
      child: Column(
        children: [
          for (final b in bars)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                children: [
                  SizedBox(width: 64, child: Text(b.label, style: t.caption, maxLines: 1)),
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: FractionallySizedBox(
                        widthFactor: b.amount <= 0 ? 0.01 : b.amount / max,
                        child: Container(
                          height: 10,
                          decoration: const BoxDecoration(color: TtColors.coral500, borderRadius: TtRadii.pillRadius),
                        ),
                      ),
                    ),
                  ),
                  SizedBox(
                    width: 72,
                    child: Text(formatInr(b.amount), style: t.caption, textAlign: TextAlign.end),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _TripRow extends StatelessWidget {
  const _TripRow({required this.trip});
  final TripEntry trip;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final kind = trip.isMeter
        ? 'Meter'
        : trip.isDelivery
        ? 'Parcel'
        : 'Ride';
    return Padding(
      padding: const EdgeInsets.all(12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  [trip.from, trip.to].where((s) => s.isNotEmpty).join(' → '),
                  style: t.bodySmallMedium,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text('${formatRelativeDay(trip.at, withTime: true)} · $kind · ${formatKm(trip.km)}', style: t.listMeta),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(formatInr(trip.fare), style: t.price),
              if (trip.paymentMode case final mode?)
                Text(mode == 'UPI' ? 'UPI' : 'Cash', style: t.caption.copyWith(color: TtColors.navy500)),
            ],
          ),
        ],
      ),
    );
  }
}
