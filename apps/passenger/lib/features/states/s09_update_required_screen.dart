import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../../common/launch.dart';
import '../../common/rider_logo.dart';

/// S-09 Update needed: this version is older than the rider app's minimum (admin Settings › Apps). The app root shows
/// it instead of every screen until the app is updated; "Update now" opens [release]'s Google Play listing.
class S09UpdateRequiredScreen extends ConsumerWidget {
  const S09UpdateRequiredScreen({super.key, required this.release, this.showcase = false});

  final AppRelease release;

  /// Opened on its own from the Design gallery: a sample version, the button does nothing.
  final bool showcase;

  @override
  Widget build(BuildContext context, WidgetRef ref) => TtUpdateRequiredView(
        logo: const RiderLogo(height: 120),
        title: 'Tamil Taxi needs to be updated',
        body: 'This version of the app is no longer supported. Update to the latest version to keep booking rides.',
        installedVersion: showcase ? '0.1.3' : ref.watch(installedAppProvider)?.version,
        onUpdate: showcase ? () {} : () => openLink(context, Uri.parse(release.storeUrl)),
      );
}
