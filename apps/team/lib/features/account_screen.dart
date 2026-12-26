import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key, required this.staff});
  final Staff staff;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    final version = ref.watch(installedAppProvider)?.version;
    return Scaffold(
      appBar: const TtAppBar(title: 'Account'),
      body: ListView(
        padding: const EdgeInsets.all(TtSpacing.gutter),
        children: [
          TtCard(
            child: Row(
              children: [
                TtAvatar(initials: initialsOf(staff.name), size: 56),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(staff.name.isEmpty ? 'No name' : staff.name, style: t.h2),
                      if (staff.email != null) Text(staff.email!, style: t.listMeta),
                      Text(staff.isOwner ? 'Owner' : staff.roleName ?? 'No role yet', style: t.listMeta),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          TtCard(
            padding: EdgeInsets.zero,
            child: ListTile(
              leading: const Icon(Symbols.open_in_new_rounded),
              title: Text('Open the admin panel', style: t.bodySmallMedium),
              subtitle: Text('For everything else: fares, zones, campaigns, settings', style: t.caption),
              onTap: () => openLink(context, 'https://admin.tamiltaxi.co.in'),
            ),
          ),
          if (ref.watch(pushProvider) == null) ...[
            const SizedBox(height: 12),
            const TtBanner(type: TtBannerType.warning, title: 'Notifications are off in this build'),
          ],
          const SizedBox(height: TtSpacing.xl),
          TtButton.secondary(
            label: 'Sign out',
            onPressed: () async {
              if (await showTtConfirm(
                context,
                title: 'Sign out?',
                message: 'You get no notifications until you sign in again.',
                confirmLabel: 'Sign out',
                cancelLabel: 'Cancel',
              )) {
                await ref.read(staffApiProvider).signOut();
              }
            },
          ),
          const SizedBox(height: TtSpacing.m),
          if (version != null)
            Text(
              'Tamil Taxi Team $version',
              textAlign: TextAlign.center,
              style: t.caption.copyWith(color: TtColors.navy500),
            ),
        ],
      ),
    );
  }
}
