import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/operator_api.dart';
import 'name_screen.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key, required this.me});
  final Operator me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    final name = ref.watch(operatorProvider).value?.name ?? me.name;
    final version = ref.watch(installedAppProvider)?.version;
    return Scaffold(
      appBar: const TtAppBar(title: 'Account'),
      body: ListView(
        padding: const EdgeInsets.all(TtSpacing.gutter),
        children: [
          TtCard(
            onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => NameScreen(initial: name))),
            child: Row(
              children: [
                TtAvatar(initials: initialsOf(name), size: 56),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: t.h2),
                      Text(showPhone(me.phone), style: t.listMeta),
                    ],
                  ),
                ),
                const Icon(Symbols.edit_rounded, color: TtColors.navy500),
              ],
            ),
          ),
          const SizedBox(height: 12),
          TtCard(
            padding: EdgeInsets.zero,
            child: ListTile(
              leading: const Icon(Symbols.privacy_tip_rounded),
              title: Text('Privacy policy', style: t.bodySmallMedium),
              onTap: () => openLink(context, 'https://www.tamiltaxi.co.in/privacy/'),
            ),
          ),
          const SizedBox(height: TtSpacing.xl),
          TtButton.secondary(
            label: 'Sign out',
            onPressed: () async {
              if (await showTtConfirm(
                context,
                title: 'Sign out?',
                message: 'Your drivers stay on your list.',
                confirmLabel: 'Sign out',
                cancelLabel: 'Cancel',
              )) {
                await ref.read(operatorApiProvider).signOut();
              }
            },
          ),
          const SizedBox(height: TtSpacing.m),
          if (version != null)
            Text(
              'Tamil Taxi Operator $version',
              textAlign: TextAlign.center,
              style: t.caption.copyWith(color: TtColors.navy500),
            ),
        ],
      ),
    );
  }
}
