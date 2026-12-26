import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'driver_screen.dart';

/// Where the online drivers are. A tap on one below moves the map there; offline drivers are never shown.
class MapTab extends ConsumerStatefulWidget {
  const MapTab({super.key});

  @override
  ConsumerState<MapTab> createState() => _MapTabState();
}

class _MapTabState extends ConsumerState<MapTab> {
  final _map = TtMapController();

  /// The first positions only: a new list every 30 s must not take the map away from where the owner moved it.
  List<LatLng>? _fit;

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const TtAppBar.driver(title: 'Map'),
    body: Loaded(
      value: ref.watch(linksProvider(Period.today)),
      onRetry: () => ref.invalidate(linksProvider(Period.today)),
      builder: _body,
    ),
  );

  Widget _body(List<DriverLink> links) {
    final onMap = [
      for (final l in links)
        if (l.driver?.position != null) l,
    ];
    if (onMap.isEmpty) {
      return const RefreshList(
        empty: Notice(icon: Symbols.location_off_rounded, text: 'No driver is online now.\nOnline drivers show here.'),
        children: [],
      );
    }
    final fit = _fit ??= [for (final l in onMap) l.driver!.position!];
    return Column(
      children: [
        Expanded(
          child: TtMap(
            controller: _map,
            center: fit.first,
            zoom: 14,
            fitPoints: fit.length > 1 ? fit : null,
            fitPadding: const EdgeInsets.all(56),
            vehicles: [
              for (final l in onMap)
                MapVehicle(
                  id: l.driver!.id,
                  position: l.driver!.position!,
                  heading: l.driver!.heading,
                  type: l.driver!.vehicle?.mapType ?? MapVehicleType.car,
                  large: true,
                ),
            ],
          ),
        ),
        ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.32),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.symmetric(vertical: TtSpacing.s),
            children: [
              for (final l in onMap)
                DriverRow(
                  link: l,
                  meta: [l.driver!.plate, ?_seen(l.driver!.seenAt)].join(' · '),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      statePill(l.driver!),
                      IconButton(
                        tooltip: 'Open driver',
                        icon: const Icon(Symbols.chevron_right_rounded),
                        onPressed: () => openDriver(context, l),
                      ),
                    ],
                  ),
                  onTap: () => _map.animateTo(l.driver!.position!, 16),
                ),
            ],
          ),
        ),
      ],
    );
  }

  /// Only when the position is old enough to mislead.
  static String? _seen(DateTime? at) {
    if (at == null) return null;
    final min = DateTime.now().difference(at).inMinutes;
    return min < 2 ? null : 'seen ${formatMinutes(min)} ago';
  }
}
