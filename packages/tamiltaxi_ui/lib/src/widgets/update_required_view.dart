import 'package:flutter/material.dart' hide Text;
import 'package:flutter/services.dart';
import 'package:material_symbols_icons/symbols.dart';

import '../theme/tt_colors.dart';
import '../theme/tt_tokens.dart';
import '../tr.dart';
import 'balanced_text.dart';
import 'tt_button.dart';

/// Shown instead of the whole app when its version is no longer supported (rider S-09, driver S-18): the app's [logo],
/// [title] and [body], the version on the phone, and one "Update now" button at the bottom. Nothing else can be
/// opened; Android's back closes the app.
class TtUpdateRequiredView extends StatelessWidget {
  const TtUpdateRequiredView({
    super.key,
    required this.logo,
    required this.title,
    required this.body,
    required this.onUpdate,
    this.installedVersion,
  });

  /// The app's logo, about 120 high.
  final Widget logo;
  final String title;
  final String body;
  final VoidCallback? onUpdate;

  /// "0.1.3", shown small under the text so support can tell which version someone has.
  final String? installedVersion;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final version = installedVersion;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: TtColors.surface,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 0, TtSpacing.gutter, TtSpacing.l),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: Center(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(vertical: TtSpacing.xl),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          logo,
                          const SizedBox(height: TtSpacing.xxl),
                          BalancedText(title, style: t.h1, textAlign: TextAlign.center),
                          const SizedBox(height: TtSpacing.s),
                          BalancedText(body, style: t.body.copyWith(color: TtColors.navy700), textAlign: TextAlign.center),
                          if (version != null && version.isNotEmpty) ...[
                            const SizedBox(height: TtSpacing.l),
                            Text('Your version: $version', style: t.caption.copyWith(color: TtColors.navy500)),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
                TtButton(label: 'Update now', icon: Symbols.download_rounded, onPressed: onUpdate),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
