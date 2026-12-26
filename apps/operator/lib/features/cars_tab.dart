import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'driver_screen.dart';

/// The cars, each with its drivers: two may share one in shifts, one online at a time.
class CarsTab extends ConsumerWidget {
  const CarsTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    return Scaffold(
      appBar: const TtAppBar.driver(title: 'Cars'),
      body: Loaded(
        value: ref.watch(linksProvider(Period.today)),
        onRetry: () => ref.invalidate(linksProvider(Period.today)),
        builder: (links) => RefreshList(
          empty: const Notice(
            icon: Symbols.directions_car_rounded,
            text: 'No cars yet.\nA car shows here when its driver accepts your invite.',
          ),
          children: [
            for (final car in carsOf(links))
              TtCard(
                padding: EdgeInsets.zero,
                margin: const EdgeInsets.only(bottom: 12),
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          if (car.drivers.first.vehicle case final kind?) ...[
                            VehicleArt(kind),
                            const SizedBox(width: 12),
                          ],
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                FittedBox(
                                  child: NumberPlate(plate: car.plate, vehicle: car.drivers.first.vehicle),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  [
                                    car.drivers.first.vehicleModel,
                                    car.drivers.first.vehicleColor,
                                  ].where((s) => s.isNotEmpty).join(' · '),
                                  style: t.listMeta,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(formatInr(car.drivers.fold(0, (sum, d) => sum + d.total)), style: t.price),
                              Text('today', style: t.caption.copyWith(color: TtColors.navy500)),
                            ],
                          ),
                        ],
                      ),
                    ),
                    for (final l in links.where((l) => l.driver?.plate == car.plate)) ...[
                      const Divider(height: 1),
                      DriverRow(
                        link: l,
                        meta: '${tripsText(l.driver!.rides)} today',
                        onTap: () => openDriver(context, l),
                      ),
                    ],
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
