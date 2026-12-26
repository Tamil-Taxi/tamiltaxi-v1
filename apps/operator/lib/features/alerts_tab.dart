import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'driver_screen.dart';

class AlertsTab extends ConsumerWidget {
  const AlertsTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    return Scaffold(
      appBar: const TtAppBar.driver(title: 'Alerts'),
      body: Loaded(
        value: ref.watch(linksProvider(Period.today)),
        onRetry: () => ref.invalidate(linksProvider(Period.today)),
        builder: (links) => RefreshList(
          empty: const Notice(icon: Symbols.check_circle_rounded, text: 'All good. Nothing needs your attention.'),
          children: [
            for (final a in alertsOf(links, DateTime.now()))
              TtCard(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                onTap: a.link.driver == null ? null : () => openDriver(context, a.link),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    switch (a.level) {
                      AlertLevel.urgent => const Icon(Symbols.error_rounded, fill: 1, color: TtColors.error),
                      AlertLevel.soon => const Icon(Symbols.schedule_rounded, color: TtColors.warningText),
                      AlertLevel.info => const Icon(Symbols.info_rounded, color: TtColors.navy500),
                    },
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(a.title, style: t.listTitle),
                          Text(
                            [
                              nameOf(a.link),
                              if (a.link.driver?.plate case final plate? when plate.isNotEmpty) plate,
                            ].join(' · '),
                            style: t.bodySmallMedium,
                          ),
                          Text(a.message, style: t.listMeta),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
