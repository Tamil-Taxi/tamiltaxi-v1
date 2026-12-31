import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../../state/app_language.dart';

/// English or தமிழ்: a tap changes the whole app at once (Account and D-02).
Future<void> showLanguageSheet(BuildContext context) => showTtSheet<void>(context, builder: (_) => const _LanguageSheet());

class _LanguageSheet extends ConsumerWidget {
  const _LanguageSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.type;
    final chosen = ref.watch(appLanguageProvider);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      const SizedBox(height: TtSpacing.s),
      Text('Language / மொழி', style: t.h1),
      const SizedBox(height: TtSpacing.l),
      TtListGroup(children: [
        for (final l in AppLanguage.values)
          TtListTile(
            icon: Symbols.translate_rounded,
            title: l.label,
            showChevron: false,
            trailing: l == chosen ? const Icon(Symbols.check_circle_rounded, fill: 1, color: TtColors.coral600) : null,
            onTap: () {
              ref.read(appLanguageProvider.notifier).choose(l);
              Navigator.of(context).pop();
            },
          ),
      ]),
      const SizedBox(height: TtSpacing.m),
    ]);
  }
}

/// D-02's language button: shows the language now, a tap opens [showLanguageSheet].
class LanguageButton extends ConsumerWidget {
  const LanguageButton({super.key, required this.onTap});
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) => TextButton.icon(
        onPressed: onTap,
        icon: const Icon(Symbols.translate_rounded, size: 20),
        label: Text(ref.watch(appLanguageProvider).label),
        style: TextButton.styleFrom(
          foregroundColor: TtColors.navy900,
          backgroundColor: TtColors.surface,
          shape: const StadiumBorder(),
          minimumSize: const Size(48, 44),
          padding: const EdgeInsets.symmetric(horizontal: TtSpacing.m),
        ),
      );
}
