import 'package:flutter/material.dart' hide Text;
import 'package:material_symbols_icons/symbols.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

import '../theme/tt_colors.dart';
import '../theme/tt_tokens.dart';
import '../tr.dart';
import 'tt_button.dart';

/// A popup the admin made (6j), Rapido style: the picture (4 : 5) in a card, a close × on it, and one button under it.
class TtPromoPopup extends StatelessWidget {
  const TtPromoPopup({
    super.key,
    required this.image,
    required this.title,
    required this.buttonLabel,
    required this.onButton,
    required this.onClose,
  });

  final ImageProvider image;

  /// What the picture says (screen readers).
  final String title;

  /// The admin's words, shown as written.
  final String buttonLabel;
  final VoidCallback onButton;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      backgroundColor: TtColors.surface,
      surfaceTintColor: Colors.transparent,
      clipBehavior: Clip.antiAlias,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(TtRadii.sheet))),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Flexible(
              child: Stack(
                children: [
                  AspectRatio(
                    aspectRatio: 4 / 5,
                    child: Semantics(
                      image: true,
                      label: title,
                      child: Image(image: image, fit: BoxFit.cover, excludeFromSemantics: true),
                    ),
                  ),
                  // A 32 dp dark circle 8 dp from the corner; the button around it keeps a full-size tap area.
                  Positioned(
                    top: 0,
                    right: 0,
                    child: IconButton(
                      tooltip: context.tr('Close'),
                      onPressed: onClose,
                      icon: Container(
                        width: 32,
                        height: 32,
                        decoration: const BoxDecoration(color: Color(0x8C000000), shape: BoxShape.circle),
                        child: const Icon(Symbols.close_rounded, size: 20, color: Colors.white),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(TtSpacing.l),
              child: TtButton(label: buttonLabel, onPressed: onButton),
            ),
          ],
        ),
      ),
    );
  }
}

/// Shows the first of [popups] this phone hasn't tapped or closed since the app started ([PopupMemory]), once its
/// picture has loaded (no empty card on a slow network): at most one a start. The button marks it tapped for good and
/// calls [open] with its link; × (or Back, or a tap outside) hides it until the next start.
Future<void> showNextTtPopup(BuildContext context, List<Promo> popups, {required Future<void> Function(String url) open}) async {
  if (_showing) return;
  _showing = true;
  try {
    final popup = await PopupMemory.next(popups);
    if (popup == null || !context.mounted) return;
    final image = NetworkImage(popup.imageUrl);
    var failed = false;
    await precacheImage(image, context, onError: (_, _) => failed = true);
    // Not loaded: tried again when Home next asks. Something else opened meanwhile: not on top of it.
    if (failed || !context.mounted || ModalRoute.of(context)?.isCurrent == false) return;
    PopupMemory.shownThisRun = true;
    final tapped = await showDialog<bool>(
      context: context,
      barrierColor: const Color(0x991E293B),
      builder: (ctx) => TtPromoPopup(
        image: image,
        title: popup.title,
        buttonLabel: popup.buttonLabel ?? '',
        onButton: () => Navigator.of(ctx).pop(true),
        onClose: () => Navigator.of(ctx).pop(false),
      ),
    );
    if (tapped == true) {
      await PopupMemory.markTapped(popup.id);
      await open(popup.linkUrl!);
    } else {
      PopupMemory.closedThisRun.add(popup.id);
    }
  } finally {
    _showing = false;
  }
}

bool _showing = false;
