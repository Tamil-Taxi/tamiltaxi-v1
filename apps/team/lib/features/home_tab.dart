import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'account_screen.dart';
import 'send_screen.dart';
import 'support_tab.dart';

/// What waits for the team, then today's numbers.
class HomeTab extends ConsumerWidget {
  const HomeTab({super.key, required this.staff, required this.onReview, required this.onSupport});
  final Staff staff;
  final ValueChanged<ReviewStage> onReview;
  final ValueChanged<SupportView> onSupport;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final home = ref.watch(homeProvider);
    final data = home.value;
    return Scaffold(
      appBar: TtAppBar(
        title: 'Hi ${staff.name.split(' ').first.isEmpty ? 'there' : staff.name.split(' ').first}',
        showBack: false,
        actions: [
          IconButton(
            tooltip: 'Account',
            onPressed: () =>
                Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => AccountScreen(staff: staff))),
            icon: TtAvatar(initials: initialsOf(staff.name), size: 36),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: data == null
          ? home.hasError && !home.isLoading
                ? LoadFailed(error: home.error!, onRetry: () => ref.invalidate(homeProvider))
                : const LoadingList()
          : RefreshIndicator(
              onRefresh: () => ref
                  .refresh(homeProvider.future)
                  .then(
                    (_) {},
                    onError: (Object e) {
                      if (context.mounted) showTtSnack(context, errorText(e));
                    },
                  ),
              child: _content(context, data),
            ),
    );
  }

  Widget _content(BuildContext context, HomeData data) {
    final s = data.stats;
    final reviews = data.reviews;
    final sos = data.openSos ?? 0;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, TtSpacing.xl),
      children: [
        if (sos > 0) ...[
          TtCard(
            color: TtColors.sos,
            borderColor: TtColors.sos,
            onTap: () => onSupport(SupportView.sos),
            child: Row(
              children: [
                const Icon(Symbols.emergency_rounded, color: Colors.white, size: 28),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    sos == 1 ? '1 SOS needs help now' : '$sos SOS alerts need help now',
                    style: context.type.bodySemibold.copyWith(color: Colors.white),
                  ),
                ),
                const Icon(Symbols.chevron_right_rounded, color: Colors.white),
              ],
            ),
          ),
        ],
        if (staff.can('engage.view')) ...[
          const SizedBox(height: TtSpacing.m),
          TtCard(
            padding: EdgeInsets.zero,
            child: ListTile(
              onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const SendScreen())),
              leading: const Icon(Symbols.campaign_rounded, color: TtColors.coral600),
              title: Text('Send a notification', style: context.type.bodySmallMedium),
              subtitle: Text('To the rider and driver apps', style: context.type.listMeta),
              trailing: const Icon(Symbols.chevron_right_rounded),
            ),
          ),
        ],
        if (reviews != null || data.openSos != null) ...[
          const SectionLabel('TO DO'),
          TtCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                if (reviews != null) ...[
                  _TodoRow(
                    icon: Symbols.description_rounded,
                    label: 'Documents to verify',
                    count: reviews[ReviewStage.documents]!,
                    onTap: () => onReview(ReviewStage.documents),
                  ),
                  const Divider(),
                  _TodoRow(
                    icon: Symbols.account_circle_rounded,
                    label: 'Profile photos to check',
                    count: reviews[ReviewStage.photos]!,
                    onTap: () => onReview(ReviewStage.photos),
                  ),
                  const Divider(),
                  _TodoRow(
                    icon: Symbols.how_to_reg_rounded,
                    label: 'Drivers ready to approve',
                    count: reviews[ReviewStage.ready]!,
                    onTap: () => onReview(ReviewStage.ready),
                  ),
                ],
                if (reviews != null && data.openSos != null) const Divider(),
                if (data.openSos != null)
                  _TodoRow(
                    icon: Symbols.confirmation_number_rounded,
                    label: 'Open tickets',
                    count: s.openTickets,
                    onTap: () => onSupport(SupportView.tickets),
                  ),
              ],
            ),
          ),
        ],
        const SectionLabel('TODAY'),
        _Numbers([
          ('Drivers online', formatCount(s.online)),
          ('Trips running', formatCount(s.active)),
          ('Booked', formatCount(s.today)),
          ('Completed', formatCount(s.completed)),
          ('Cancelled', formatCount(s.cancelled)),
          ('No driver found', formatCount(s.missed)),
          ('Fares', formatInr(s.fares)),
          ('Approved drivers', formatCount(s.approved)),
        ]),
      ],
    );
  }
}

class _TodoRow extends StatelessWidget {
  const _TodoRow({required this.icon, required this.label, required this.count, required this.onTap});
  final IconData icon;
  final String label;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return ListTile(
      onTap: onTap,
      leading: Icon(icon, color: count > 0 ? TtColors.coral600 : TtColors.navy300),
      title: Text(label, style: t.bodySmallMedium),
      trailing: count > 0
          ? Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: const BoxDecoration(color: TtColors.coral600, borderRadius: TtRadii.pillRadius),
              child: Text('$count', style: t.bodySmallMedium.copyWith(color: Colors.white)),
            )
          : const Icon(Symbols.check_rounded, color: TtColors.success),
    );
  }
}

/// Two numbers a row.
class _Numbers extends StatelessWidget {
  const _Numbers(this.items);
  final List<(String, String)> items;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    Widget tile((String, String) n) => TtCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(n.$2, style: TtTextStyles.tabular(t.h1), maxLines: 1, overflow: TextOverflow.ellipsis),
          Text(n.$1, style: t.listMeta),
        ],
      ),
    );
    return Column(
      children: [
        for (var i = 0; i < items.length; i += 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Row(
              children: [
                Expanded(child: tile(items[i])),
                const SizedBox(width: 10),
                Expanded(child: tile(items[i + 1])),
              ],
            ),
          ),
      ],
    );
  }
}
