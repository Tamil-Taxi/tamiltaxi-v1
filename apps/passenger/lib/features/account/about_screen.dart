import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../../common/launch.dart';
import '../../common/rider_logo.dart';

import '../../router/routes.dart';

/// Account › About Tamil Taxi: wordmark, version, the 0% commission mission, and links.
class AboutScreen extends ConsumerWidget {
  const AboutScreen({super.key, this.showcase = false});

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    // The installed build's own version (null in mock mode).
    final version = ref.watch(installedAppProvider)?.version;
    return Scaffold(
      appBar: const TtAppBar(
        title: 'About Tamil Taxi',
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: ListView(
        padding: EdgeInsets.fromLTRB(16, 32, 16, 24 + MediaQuery.paddingOf(context).bottom),
        children: [
          const Center(child: RiderLogo(width: 160)),
          if (version != null) ...[
            const SizedBox(height: 8),
            Text(
              'Version $version',
              style: t.bodySmall.copyWith(color: TtColors.navy500),
              textAlign: TextAlign.center,
            ),
          ],
          const SizedBox(height: 12),
          const Center(child: CommissionBadge(large: true)),
          const SizedBox(height: 24),
          Text(
            'Tamil Taxi is a free ride and parcel app built in Tamil Nadu. Drivers pay no commission and no '
            'subscription, so they keep 100% of each fare and you pay a fair price, directly to them in cash '
            'or UPI.',
            style: t.body.copyWith(color: TtColors.navy700),
          ),
          const SizedBox(height: 24),
          TtListGroup(
            children: [
              TtListTile(
                icon: Symbols.gavel_rounded,
                title: 'Terms of service',
                onTap: () => context.push(Routes.legal('terms')),
              ),
              TtListTile(
                icon: Symbols.policy_rounded,
                title: 'Privacy policy',
                onTap: () => context.push(Routes.legal('privacy')),
              ),
              TtListTile(
                icon: Symbols.star_rounded,
                title: 'Rate us',
                onTap: () => openLink(
                  context,
                  Uri.parse(
                    'https://play.google.com/store/apps/details?id=com.tamiltaxi.passenger',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          Text(
            'Made in Tamil Nadu',
            style: t.caption,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}
