import 'dart:math' as math;

import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../state/driver_account.dart';
import '../../state/rate_card.dart';

/// Account › Rate card: what each of the driver's services pays in the city they are in, one tab per service (an
/// auto: Auto, Parcels). In town: the rate per km (day and night, or by distance), base, minimum fare, time and waiting; then
/// whole fares for a few distances, day and night; then the extras (peak, the rider's extra, the cancellation fee while it
/// is on). Cabs also show rentals and
/// outstation; goods trucks goods to another town. Same rates the rider app quotes.
class RateCardScreen extends ConsumerStatefulWidget {
  const RateCardScreen({super.key, this.showcase = false, this.showcaseKind = VehicleKind.auto});

  /// Opened on its own from the Design gallery: [showcaseKind] at the built-in rates.
  final bool showcase;
  final VehicleKind showcaseKind;

  @override
  ConsumerState<RateCardScreen> createState() => _RateCardScreenState();
}

enum _Kind { inTown, rentals, outstation, goodsOutstation }

typedef _Tab = ({String label, _Kind kind, VehicleKind vehicle});

/// The tabs for a [k] driver: their own rides or parcels first, then what else they take.
List<_Tab> _tabsFor(VehicleKind k) => switch (k) {
      VehicleKind.bike => [
          (label: 'Bike', kind: _Kind.inTown, vehicle: k),
          (label: 'Parcels', kind: _Kind.inTown, vehicle: VehicleKind.goodsBike),
        ],
      VehicleKind.scooty => [
          (label: 'Scooty', kind: _Kind.inTown, vehicle: k),
          (label: 'Bike', kind: _Kind.inTown, vehicle: VehicleKind.bike),
          (label: 'Parcels', kind: _Kind.inTown, vehicle: VehicleKind.scootyParcel),
          (label: 'Bike parcels', kind: _Kind.inTown, vehicle: VehicleKind.goodsBike),
        ],
      VehicleKind.auto => [
          (label: 'Auto', kind: _Kind.inTown, vehicle: k),
          (label: 'Parcels', kind: _Kind.inTown, vehicle: VehicleKind.autoParcel),
        ],
      VehicleKind.cab || VehicleKind.sedan || VehicleKind.suv => [
          (label: k.label, kind: _Kind.inTown, vehicle: k),
          (label: 'Rentals', kind: _Kind.rentals, vehicle: k),
          (label: 'Outstation', kind: _Kind.outstation, vehicle: k),
        ],
      VehicleKind.threeWheeler => [
          (label: 'Parcels', kind: _Kind.inTown, vehicle: k),
          (label: 'Auto parcels', kind: _Kind.inTown, vehicle: VehicleKind.autoParcel),
          (label: 'Another town', kind: _Kind.goodsOutstation, vehicle: k),
        ],
      VehicleKind.miniTruck || VehicleKind.pickup => [
          (label: 'Parcels', kind: _Kind.inTown, vehicle: k),
          (label: 'Another town', kind: _Kind.goodsOutstation, vehicle: k),
        ],
      // No parcels in town: its in-town rates price Packers & Movers moves.
      VehicleKind.truck => [
          (label: 'In town', kind: _Kind.inTown, vehicle: k),
          (label: 'Another town', kind: _Kind.goodsOutstation, vehicle: k),
        ],
      _ => [(label: k.isGoods ? 'Parcels' : k.label, kind: _Kind.inTown, vehicle: k)],
    };

/// The built-in rates with the night fares the server has on.
final _showcaseCard = RateCard(
  rules: RateCard.demo.rules,
  autoNight: const NightFare(multiplier: 1.5, startHour: 22, endHour: 5),
  bikeNight: const NightFare(multiplier: 4 / 3, startHour: 22, endHour: 6),
);

/// The distances the fare table shows, in km.
const _tableKm = [3, 5, 7, 10, 15, 20];

class _RateCardScreenState extends ConsumerState<RateCardScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final kind = widget.showcase ? widget.showcaseKind : ref.watch(driverProfileProvider).value?.vehicleKind;
    final card = widget.showcase ? AsyncData(_showcaseCard) : ref.watch(rateCardProvider);
    final tabs = kind == null ? const <_Tab>[] : _tabsFor(kind);
    final tab = tabs.isEmpty ? null : tabs[_tab.clamp(0, tabs.length - 1)];

    return Scaffold(
      backgroundColor: TtColors.background,
      appBar: const TtAppBar(title: 'Rate card'),
      body: card.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, _) => Center(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text("Couldn't load the rates.", style: t.body),
            TtButton.text(label: 'Retry', onPressed: () => ref.invalidate(rateCardProvider)),
          ]),
        ),
        data: (rc) => tab == null
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.l, TtSpacing.gutter, TtSpacing.xl),
                children: [
                  if (tabs.length > 1) ...[
                    ChoiceChips<int>(
                      options: [for (var i = 0; i < tabs.length; i++) i],
                      labelOf: (i) => tabs[i].label,
                      selected: {_tab.clamp(0, tabs.length - 1)},
                      solid: true,
                      onChanged: (i) => setState(() => _tab = i),
                    ),
                    const SizedBox(height: TtSpacing.l),
                  ],
                  ...switch (tab.kind) {
                    _Kind.inTown => _inTown(context, rc, tab.vehicle),
                    _Kind.rentals => _rentals(context, rc, tab.vehicle),
                    _Kind.outstation => _outstation(context, rc, tab.vehicle),
                    _Kind.goodsOutstation => _goodsOutstation(context, rc, tab.vehicle),
                  },
                ],
              ),
      ),
    );
  }

  List<Widget> _inTown(BuildContext context, RateCard rc, VehicleKind v) {
    final r = rc.ruleFor(v);
    final t = context.type;
    final night = rc.nightFor(v);
    final waitMax = math.min(rc.waitMaxCharge, r.waitMaxCharge ?? rc.waitMaxCharge);
    final nightHours = night == null ? '' : '${_hour(night.startHour)} to ${_hour(night.endHour)}';
    final dayHours = night == null ? '' : '${_hour(night.endHour)} to ${_hour(night.startHour)}';
    // Two-wheelers have a night rate and minimum of their own; autos pay the whole fare × the night multiplier.
    final nightPerKm = night == null ? null : r.nightPerKm(night.multiplier);
    int fare(int km, double multiplier) => FareEngine.quoteRule(
          Seed.vehicle(v),
          r,
          RouteEstimate(distanceKm: km.toDouble(), durationMin: FareEngine.durationFor(km.toDouble())),
          night: multiplier,
        ).total;
    return [
      _Section(title: 'Trip fare', children: [
        _Rates(title: 'Distance fare', note: 'For the km of the trip', rates: [
          if (r.kmSlabs case final slabs?)
            for (var i = 0; i < slabs.length; i++) (kmSlabLabel(slabs, i), '', _rs(slabs[i].perKm))
          else if (nightPerKm != null) ...[
            ('Day', dayHours, _rs(r.perKm)),
            ('Night', nightHours, _rs(nightPerKm)),
          ] else
            ('Every km', '', _rs(r.perKm)),
        ]),
        if (r.base > 0) _Line('Base fare', 'To start the trip', formatInr(r.base)),
        _Line('Minimum fare', 'A short trip pays at least this', formatInr(r.minFare)),
        if (nightPerKm != null) _Line('Minimum fare at night', nightHours, formatInr(r.nightMinFare!)),
        // Autos and two-wheelers have none (by the km only).
        if (r.perMin > 0) _Line('Time', 'For the minutes of the trip', _rs(r.perMin), unit: 'per min'),
        _Line('Waiting at pickup', 'After ${rc.freeWaitMin} min, up to ${formatInr(waitMax)}', '+ ${formatInr(r.waitPerMin)}',
            unit: 'per min'),
      ]),
      const SizedBox(height: TtSpacing.m),
      _Section(title: 'What you get', children: [
        _FareTable(
          columns: night == null ? const [('Fare', '')] : [('Day', dayHours), ('Night', nightHours)],
          rows: [
            for (final km in _tableKm) (km, [formatInr(fare(km, 1)), if (night != null) formatInr(fare(km, night.multiplier))]),
          ],
        ),
      ]),
      const SizedBox(height: TtSpacing.m),
      _Section(title: 'Extras', children: [
        if (night != null && nightPerKm == null)
          _Line('Night fare', 'Booked $nightHours: the whole fare, instead of peak', _x(night.multiplier)),
        _Line('Peak time', 'Busy hours and areas, shown on the request', 'Up to ${_x(rc.maxMultiplier)}'),
        const _Line('Rider’s extra', 'Riders can add ₹10–30 when nobody took the trip', 'All yours'),
        if (rc.cancellationFee != null)
          _Line('Cancellation fee', 'A rider cancels after you arrive: added to your next trip', formatInr(rc.cancellationFee!)),
      ]),
      const SizedBox(height: TtSpacing.l),
      Text(
        'You see the full fare on every request before you accept.',
        style: t.caption.copyWith(color: TtColors.navy500),
      ),
    ];
  }

  List<Widget> _rentals(BuildContext context, RateCard rc, VehicleKind v) {
    final r = rc.pricing.rental[v];
    if (r == null) return [const _Empty()];
    final packages = RideModeRates.packages;
    return [
      _Section(title: 'Packages', children: [
        for (var i = 0; i < packages.length && i < r.prices.length; i++)
          _Line('${packages[i].hours} hr${packages[i].hours == 1 ? '' : 's'}', '${packages[i].km} km included', formatInr(r.prices[i])),
      ]),
      const SizedBox(height: TtSpacing.m),
      _Section(title: 'Past the package', children: [
        _Line('Extra distance', 'Per km', _rs(r.extraKm)),
        _Line('Extra time', 'Per minute', _rs(r.extraMin)),
      ]),
    ];
  }

  List<Widget> _outstation(BuildContext context, RateCard rc, VehicleKind v) {
    final r = rc.pricing.outstation[v];
    if (r == null) return [const _Empty()];
    return [
      _Section(title: 'Outstation', children: [
        _Line('One way', 'Per km, at least ${r.oneWayMinKm} km', _rs(r.oneWayPerKm)),
        _Line('Round trip', 'Per km, there and back', _rs(r.roundTripPerKm)),
        _Line('Waiting there', 'Per hour, and when back late', formatInr(r.waitPerHour)),
        _Line('Driver’s allowance', 'Per 24 hours', formatInr(r.allowancePerDay)),
      ]),
    ];
  }

  List<Widget> _goodsOutstation(BuildContext context, RateCard rc, VehicleKind v) {
    final r = rc.pricing.goodsOutstation[v];
    if (r == null) return [const _Empty()];
    return [
      _Section(title: 'Goods to another town', children: [
        _Line('Distance', 'Per km, one way, at least ${r.minKm} km', _rs(r.perKm)),
      ]),
    ];
  }

  /// "₹9", "₹0.30", "₹5.50".
  static String _rs(double v) => v == v.roundToDouble() ? '₹${v.toStringAsFixed(0)}' : '₹${v.toStringAsFixed(2)}';

  /// "1.5×".
  static String _x(double m) => '${m == m.roundToDouble() ? m.toStringAsFixed(0) : m.toStringAsFixed(1)}×';

  /// "10 pm", "5 am", "12 am".
  static String _hour(int h) => '${h % 12 == 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}';
}

/// One rate: what it is, a line about it, and the amount ("₹1" then a grey "per min").
class _Line extends StatelessWidget {
  const _Line(this.label, this.note, this.value, {this.unit = ''});
  final String label;
  final String note;
  final String value;
  final String unit;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: TtSpacing.l, vertical: TtSpacing.m),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: t.bodyMedium),
            Text(note, style: t.bodySmall.copyWith(color: TtColors.navy500)),
          ]),
        ),
        const SizedBox(width: TtSpacing.m),
        _Amount(value, unit),
      ]),
    );
  }
}

/// "₹15 per km": the amount in bold, its unit in grey.
class _Amount extends StatelessWidget {
  const _Amount(this.value, this.unit);
  final String value;
  final String unit;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
      Text(value, style: TtTextStyles.tabular(t.bodySemibold)),
      if (unit.isNotEmpty) ...[
        const SizedBox(width: TtSpacing.xs),
        Text(unit, style: t.bodySmall.copyWith(color: TtColors.navy500)),
      ],
    ]);
  }
}

/// The rates per km, one under the other: the stretch or time of day, a dash, the rate.
class _Rates extends StatelessWidget {
  const _Rates({required this.title, required this.note, required this.rates});
  final String title;
  final String note;

  /// Label, a small line under it (may be empty), rate.
  final List<(String, String, String)> rates;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Padding(
      padding: const EdgeInsets.fromLTRB(TtSpacing.l, TtSpacing.m, TtSpacing.l, TtSpacing.s),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(title, style: t.bodyMedium),
        Text(note, style: t.bodySmall.copyWith(color: TtColors.navy500)),
        const SizedBox(height: TtSpacing.s),
        for (final (label, small, rate) in rates)
          Padding(
            padding: const EdgeInsets.fromLTRB(TtSpacing.s, TtSpacing.s, 0, TtSpacing.s),
            child: Row(children: [
              Expanded(
                flex: 3,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(label, style: t.body),
                  if (small.isNotEmpty) Text(small, style: t.bodySmall.copyWith(color: TtColors.navy500)),
                ]),
              ),
              Container(width: TtSpacing.m, height: 1, color: TtColors.divider),
              const SizedBox(width: TtSpacing.m),
              Expanded(
                flex: 2,
                child: FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: _Amount(rate, 'per km')),
              ),
            ]),
          ),
      ]),
    );
  }
}

/// Whole fares for a few distances: km, then a column for the day and one for the night.
class _FareTable extends StatelessWidget {
  const _FareTable({required this.columns, required this.rows});

  /// Heading and the hours under it (may be empty).
  final List<(String, String)> columns;
  final List<(int, List<String>)> rows;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    Widget row(List<Widget> cells, {Color? color}) => Container(
          color: color,
          padding: const EdgeInsets.symmetric(horizontal: TtSpacing.l, vertical: TtSpacing.s),
          child: Row(children: [
            Expanded(flex: 3, child: cells.first),
            for (final c in cells.skip(1)) Expanded(flex: 4, child: Align(alignment: Alignment.centerRight, child: c)),
          ]),
        );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: TtSpacing.s),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        row([
          Text('Distance', style: t.bodySmall.copyWith(color: TtColors.navy500)),
          for (final (label, hours) in columns)
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(label, style: t.bodyMedium),
              if (hours.isNotEmpty)
                FittedBox(fit: BoxFit.scaleDown, child: Text(hours, style: t.caption.copyWith(color: TtColors.navy500))),
            ]),
        ]),
        for (final (i, (km, fares)) in rows.indexed)
          row([
            Text('$km km', style: t.body),
            for (final f in fares) Text(f, style: TtTextStyles.tabular(t.bodySemibold)),
          ], color: i.isEven ? TtColors.background : null),
      ]),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return TtCard(
      padding: EdgeInsets.zero,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: TtSpacing.l, vertical: TtSpacing.m),
          decoration: const BoxDecoration(
            color: TtColors.coral50,
            borderRadius: BorderRadius.vertical(top: Radius.circular(TtRadii.card)),
          ),
          child: Text(title, style: context.type.bodySemibold.copyWith(color: TtColors.coral600)),
        ),
        for (var i = 0; i < children.length; i++) ...[
          if (i > 0) const Divider(height: 1, indent: TtSpacing.l, endIndent: TtSpacing.l),
          children[i],
        ],
      ]),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty();

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: TtSpacing.xl),
        child: Text('No rates for this yet.', textAlign: TextAlign.center, style: context.type.body),
      );
}
