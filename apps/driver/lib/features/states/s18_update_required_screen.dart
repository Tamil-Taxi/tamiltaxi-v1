import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../../common/driver_logo.dart';
import '../../common/launch.dart';
import '../../common/showcase.dart';

/// S-18 Update needed: this version is older than the driver app's minimum (admin Settings › Apps). The app root
/// shows it instead of every screen until the app is updated; "Update now" opens [release]'s Google Play listing.
class S18UpdateRequiredScreen extends ConsumerWidget {
  const S18UpdateRequiredScreen({super.key, required this.release, this.showcase = false});

  final AppRelease release;

  /// Opened on its own from the Design gallery: a sample version, the button only shows a note.
  final bool showcase;

  @override
  Widget build(BuildContext context, WidgetRef ref) => TtUpdateRequiredView(
        logo: const DriverLogo(height: 120),
        title: 'Tamil Taxi Driver needs to be updated',
        body: 'This version of the app is no longer supported. Update to the latest version to keep getting rides.',
        installedVersion: showcase ? '0.1.4' : ref.watch(installedAppProvider)?.version,
        onUpdate: unlessShowcase(context, showcase, () => openStoreListing(context, release.storeUrl)),
      );
}
