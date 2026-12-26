import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'driver_screen.dart';

/// The approval queue, the longest waiting first (as in the admin panel's Drivers › Approvals).
class VerifyTab extends ConsumerWidget {
  const VerifyTab({super.key, required this.stage, required this.onStage});
  final ReviewStage stage;
  final ValueChanged<ReviewStage> onStage;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final counts = ref.watch(homeProvider).value?.reviews;
    return Scaffold(
      appBar: const TtAppBar(title: 'Verify', showBack: false),
      body: Column(
        children: [
          FilterRow(
            options: ReviewStage.values,
            selected: stage,
            labelOf: (s) => (counts?[s] ?? 0) > 0 ? '${s.label} · ${counts![s]}' : s.label,
            onChanged: onStage,
          ),
          Expanded(
            child: PagedList<DriverInfo>(
              query: stage,
              load: (page) => ref.read(staffApiProvider).reviews(stage, page),
              emptyIcon: Symbols.task_alt_rounded,
              emptyText: switch (stage) {
                ReviewStage.documents => 'All documents are checked',
                ReviewStage.photos => 'All profile photos are checked',
                ReviewStage.ready => 'Nobody is waiting for approval',
                ReviewStage.driver => 'No driver has uploads left to send',
              },
              itemBuilder: (context, d) => DriverCard(
                driver: d,
                onTap: () =>
                    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => DriverScreen(id: d.id))),
                footer: _Waiting(driver: d, stage: stage),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// "Vehicle RC, Insurance · 2 h ago".
class _Waiting extends StatelessWidget {
  const _Waiting({required this.driver, required this.stage});
  final DriverInfo driver;
  final ReviewStage stage;

  @override
  Widget build(BuildContext context) {
    final what = switch (stage) {
      ReviewStage.ready => 'Every check is done',
      ReviewStage.driver => 'Not all uploaded yet',
      _ => driver.waiting.map((u) => u.kind.label).join(', '),
    };
    final since = driver.updatedAt;
    return Text(
      since == null ? what : '$what · ${formatWhen(since)}',
      style: context.type.caption.copyWith(color: TtColors.warningText, fontWeight: FontWeight.w600),
    );
  }
}
