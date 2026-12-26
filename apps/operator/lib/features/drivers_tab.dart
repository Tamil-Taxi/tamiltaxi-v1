import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'driver_screen.dart';
import 'invite_sheet.dart';

class DriversTab extends ConsumerWidget {
  const DriversTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: TtAppBar.driver(
      title: 'Drivers',
      actions: [
        IconButton(
          tooltip: 'Invite a driver',
          icon: const Icon(Symbols.person_add_rounded),
          onPressed: () => showInviteSheet(context),
        ),
      ],
    ),
    body: Loaded(
      value: ref.watch(linksProvider(Period.today)),
      onRetry: () => ref.invalidate(linksProvider(Period.today)),
      builder: (links) => RefreshList(
        empty: Notice(
          icon: Symbols.group_add_rounded,
          text: 'No drivers yet. Invite one by phone number.',
          action: TtButton(label: 'Invite a driver', expand: false, onPressed: () => showInviteSheet(context)),
        ),
        children: [
          for (final l in links)
            TtCard(
              padding: EdgeInsets.zero,
              margin: const EdgeInsets.only(bottom: 10),
              child: l.driver == null
                  ? DriverRow(
                      link: l,
                      meta: 'Invite sent',
                      trailing: TextButton(onPressed: () => _withdraw(context, ref, l), child: const Text('Withdraw')),
                    )
                  : DriverRow(link: l, meta: l.driver!.plate, onTap: () => openDriver(context, l)),
            ),
        ],
      ),
    ),
  );

  Future<void> _withdraw(BuildContext context, WidgetRef ref, DriverLink link) async {
    final isSure = await showTtConfirm(
      context,
      title: 'Withdraw this invite?',
      message: '${showPhone(link.phone)} can no longer accept it. You can invite them again.',
      confirmLabel: 'Withdraw',
      cancelLabel: 'Keep',
    );
    if (!isSure || !context.mounted) return;
    await runAction(context, ref, () => ref.read(operatorApiProvider).remove(link.id), done: 'Invite withdrawn');
  }
}
