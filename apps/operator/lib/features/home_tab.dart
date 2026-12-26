import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'account_screen.dart';
import 'driver_screen.dart';
import 'invite_sheet.dart';
import 'shell.dart';

class HomeTab extends ConsumerStatefulWidget {
  const HomeTab({super.key, required this.me, required this.onOpen});
  final Operator me;
  final ValueChanged<OperatorTab> onOpen;

  @override
  ConsumerState<HomeTab> createState() => _HomeTabState();
}

class _HomeTabState extends ConsumerState<HomeTab> {
  Period _period = Period.today;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: TtAppBar.driver(
      title: widget.me.name,
      actions: [
        IconButton(
          tooltip: 'Account',
          icon: const Icon(Symbols.account_circle_rounded),
          onPressed: () =>
              Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => AccountScreen(me: widget.me))),
        ),
      ],
    ),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, 0),
          child: TtSegmented<Period>(
            options: Period.values,
            labelOf: (p) => p.label,
            selected: _period,
            compact: true,
            onChanged: (p) => setState(() => _period = p),
          ),
        ),
        Expanded(
          child: Loaded(
            value: ref.watch(linksProvider(_period)),
            onRetry: () => ref.invalidate(linksProvider(_period)),
            builder: (links) => _body(context, links),
          ),
        ),
      ],
    ),
  );

  Widget _body(BuildContext context, List<DriverLink> links) {
    final t = context.type;
    final joined = links.where((l) => l.driver != null).toList()
      ..sort((a, b) => b.driver!.total.compareTo(a.driver!.total));
    if (links.isEmpty) {
      return RefreshList(
        empty: Notice(
          icon: Symbols.group_add_rounded,
          text: 'Invite the drivers of your cars.\nTheir trips and fares then show here.',
          action: TtButton(label: 'Invite a driver', expand: false, onPressed: () => showInviteSheet(context)),
        ),
        children: const [],
      );
    }
    final drivers = [for (final l in joined) l.driver!];
    int count(DriverState s) => drivers.where((d) => d.state == s).length;
    final urgent = alertsOf(links, DateTime.now()).where((a) => a.level != AlertLevel.info).length;
    return RefreshList(
      children: [
        TtCard(
          child: Column(
            children: [
              Text('Total fares', style: t.bodySmall.copyWith(color: TtColors.navy500)),
              FittedBox(child: Text(formatInr(drivers.fold(0, (sum, d) => sum + d.total)), style: t.heroSmall)),
              Text('Passengers pay your drivers directly', style: t.caption.copyWith(color: TtColors.navy500)),
              const Divider(height: TtSpacing.xl),
              Figures(
                items: [
                  (value: formatCount(drivers.fold(0, (sum, d) => sum + d.rides)), label: 'Trips'),
                  (value: formatKm(drivers.fold(0, (sum, d) => sum + d.km)), label: 'Distance'),
                  (value: hoursText(drivers.fold(0, (sum, d) => sum + d.onlineHours)), label: 'Online'),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        TtCard(
          onTap: () => widget.onOpen(OperatorTab.map),
          child: Figures(
            items: [
              (value: '${count(DriverState.onTrip)}', label: 'On trip'),
              (value: '${count(DriverState.online)}', label: 'Waiting'),
              (value: '${count(DriverState.offline) + count(DriverState.notApproved)}', label: 'Offline'),
            ],
          ),
        ),
        if (urgent > 0) ...[
          const SizedBox(height: 12),
          TtBanner(
            type: TtBannerType.warning,
            title: urgent == 1 ? '1 thing needs attention' : '$urgent things need attention',
            message: 'Documents and driver accounts',
            onTap: () => widget.onOpen(OperatorTab.alerts),
          ),
        ],
        const SizedBox(height: TtSpacing.xl),
        Text('Drivers', style: t.h2),
        const SizedBox(height: TtSpacing.m),
        if (joined.isEmpty)
          Text(
            'No one has accepted your invite yet. Ask them to open the Tamil Taxi Driver app.',
            style: t.bodySmall.copyWith(color: TtColors.navy700),
          ),
        for (final l in joined)
          TtCard(
            padding: EdgeInsets.zero,
            margin: const EdgeInsets.only(bottom: 10),
            child: DriverRow(
              link: l,
              meta: '${tripsText(l.driver!.rides)} · ${hoursText(l.driver!.onlineHours)} online',
              trailing: Text(formatInr(l.driver!.total), style: t.price),
              onTap: () => openDriver(context, l, period: _period),
            ),
          ),
      ],
    );
  }
}
