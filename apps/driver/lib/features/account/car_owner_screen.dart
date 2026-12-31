import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../common/launch.dart';
import '../../common/load_error.dart';
import '../../state/car_owner.dart';
import '../../state/live_helpers.dart';
import 'account_providers.dart';

/// Account › Car owner: accept or decline a car owner's invite, see who you drive for, leave them. Says what the owner
/// sees before the driver accepts.
class CarOwnerScreen extends ConsumerStatefulWidget {
  const CarOwnerScreen({super.key});

  @override
  ConsumerState<CarOwnerScreen> createState() => _CarOwnerScreenState();
}

class _CarOwnerScreenState extends ConsumerState<CarOwnerScreen> {
  /// The invite or owner being answered (its buttons wait).
  String? _busy;

  Future<void> _run(CarOwner owner, Future<void> Function() action, String done) async {
    if (_busy != null) return;
    setState(() => _busy = owner.linkId);
    try {
      await action();
      if (mounted) showTtSnack(context, done, success: true);
    } on Exception catch (e) {
      if (mounted) showTtSnack(context, userMessage(e));
    }
    if (!mounted) return;
    setState(() => _busy = null);
    ref.invalidate(carOwnerProvider);
  }

  Future<void> _leave(CarOwner owner) async {
    final ok = await showTtConfirm(
      context,
      title: 'Leave ${owner.name}?',
      message: "They won't see your trips or location any more. If you drive their car, change to your own vehicle to go online.",
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
      destructive: true,
    );
    if (ok && mounted) await _run(owner, () => ref.read(liveJobsProvider).leaveCarOwner(owner.linkId), 'You left ${owner.name}');
  }

  @override
  Widget build(BuildContext context) {
    final info = ref.watch(carOwnerProvider);
    final value = info.value;
    final current = value?.current;
    return Scaffold(
      backgroundColor: TtColors.background,
      appBar: const TtAppBar(title: 'Car owner'),
      body: value == null
          ? info.hasError
              ? LoadError(error: info.error!, what: 'your car owner', onRetry: () => ref.invalidate(carOwnerProvider))
              : const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(TtSpacing.gutter),
              children: [
                if (value.isEmpty)
                  const EmptyState(
                    illustration: Icon(Symbols.car_rental_rounded, size: 72, color: TtColors.navy300),
                    title: 'No car owner',
                    message: "Driving someone else's car? Ask them to invite your number in the Tamil Taxi Operator app.",
                  ),
                if (current != null)
                  _OwnerCard(
                    owner: current,
                    line: 'You drive for them',
                    actions: [
                      TtButton.secondary(
                        label: 'Leave',
                        loading: _busy == current.linkId,
                        onPressed: () => _leave(current),
                      ),
                    ],
                  ),
                for (final invite in value.invites)
                  _OwnerCard(
                    owner: invite,
                    line: 'wants to add you as their driver',
                    actions: [
                      TtButton(
                        label: 'Accept',
                        loading: _busy == invite.linkId,
                        // One owner at a time.
                        onPressed: current != null
                            ? null
                            : () => _run(invite, () => ref.read(liveJobsProvider).acceptCarOwner(invite.linkId), 'You drive for ${invite.name} now'),
                      ),
                      const SizedBox(height: TtSpacing.s),
                      TtButton.secondary(
                        label: 'Decline',
                        onPressed: _busy != null
                            ? null
                            : () => _run(invite, () => ref.read(liveJobsProvider).leaveCarOwner(invite.linkId), 'Invite declined'),
                      ),
                      if (current != null)
                        Padding(
                          padding: const EdgeInsets.only(top: TtSpacing.s),
                          child: Text('Leave ${current.name} first to accept.', style: context.type.bodySmall, textAlign: TextAlign.center),
                        ),
                    ],
                  ),
                if (!value.isEmpty) const _WhatTheySee(),
              ],
            ),
    );
  }
}

class _OwnerCard extends StatelessWidget {
  const _OwnerCard({required this.owner, required this.line, required this.actions});
  final CarOwner owner;
  final String line;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Padding(
      padding: const EdgeInsets.only(bottom: TtSpacing.m),
      child: TtCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(owner.name, style: t.h2, maxLines: 2, overflow: TextOverflow.ellipsis),
                Text(line, style: t.body.copyWith(color: TtColors.navy700)),
                Text(formatContactPhone(owner.phone), style: t.bodySmall),
              ]),
            ),
            IconButton.filledTonal(
              tooltip: context.tr('Call ${owner.name}'),
              style: IconButton.styleFrom(backgroundColor: TtColors.coral50, foregroundColor: TtColors.coral600),
              onPressed: () => dialNumber(context, owner.phone, name: owner.name),
              icon: const Icon(Symbols.call_rounded, fill: 1),
            ),
          ]),
          const SizedBox(height: TtSpacing.l),
          ...actions,
        ]),
      ),
    );
  }
}

class _WhatTheySee extends StatelessWidget {
  const _WhatTheySee();

  static const _sees = [
    (Symbols.directions_car_rounded, 'Your name, number, vehicle and rating'),
    (Symbols.receipt_long_rounded, 'Your trips, fares and online hours, from the day you accept'),
    (Symbols.location_on_rounded, "Your live location while you're online"),
    (Symbols.badge_rounded, 'Which documents are verified and when they end'),
  ];

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    Widget row(IconData icon, String text, {Color color = TtColors.navy700}) => Padding(
          padding: const EdgeInsets.only(top: TtSpacing.m),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(icon, size: 20, color: color),
            const SizedBox(width: TtSpacing.m),
            Expanded(child: Text(text, style: t.body)),
          ]),
        );
    return TtCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('What a car owner sees', style: t.bodySemibold),
        for (final (icon, text) in _sees) row(icon, text),
        row(Symbols.block_rounded, "Never your passengers, your UPI ID or your document photos", color: TtColors.error),
        const SizedBox(height: TtSpacing.m),
        Text('Passengers still pay you. You can leave at any time.', style: t.bodySmall),
      ]),
    );
  }
}
