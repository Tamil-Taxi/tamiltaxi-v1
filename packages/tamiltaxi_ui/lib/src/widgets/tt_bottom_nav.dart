import 'package:flutter/material.dart' hide Text;

import '../theme/tt_colors.dart';
import '../theme/tt_tokens.dart';
import '../tr.dart';

/// One destination in [TtBottomNav].
class TtNavItem {
  const TtNavItem({required this.icon, required this.label});
  final IconData icon;
  final String label;
}

/// Bottom navigation (4 items): active item gets a coral-50 pill behind a filled coral icon.
///
/// [floating] (rider app) lifts it off the bottom edge as a white capsule, 16 from the sides and 12 above the
/// gesture bar, over a soft white fade so text scrolling behind it does not clash with the labels. Its Scaffold
/// needs `extendBody: true`; screens then get the bar's height as bottom padding (`MediaQuery.paddingOf`).
class TtBottomNav extends StatelessWidget {
  const TtBottomNav({
    super.key,
    required this.items,
    required this.currentIndex,
    required this.onTap,
    this.iconWeight = 400,
    this.floating = false,
  });

  final List<TtNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;

  /// Material Symbols stroke weight (100–700) for every icon in the bar.
  final double iconWeight;

  /// A rounded capsule over the screen instead of a flat bar under it.
  final bool floating;

  @override
  Widget build(BuildContext context) {
    final tabs = Row(children: [for (var i = 0; i < items.length; i++) Expanded(child: _tab(context, i))]);
    if (!floating) {
      return DecoratedBox(
        decoration: const BoxDecoration(
          color: TtColors.surface,
          border: Border(top: BorderSide(color: TtColors.divider)),
        ),
        child: SafeArea(top: false, child: SizedBox(height: 76, child: tabs)),
      );
    }
    return Stack(
      children: [
        // Taps on the fade reach the screen behind it; only the capsule takes them.
        const Positioned.fill(
          child: IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x00FFFFFF), Color(0xF0FFFFFF), TtColors.surface],
                  stops: [0, 0.55, 1],
                ),
              ),
            ),
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: TtColors.surface,
                borderRadius: TtRadii.pillRadius,
                border: Border.all(color: TtColors.divider),
                boxShadow: TtShadows.raised,
              ),
              // Ink of the tabs paints here, above the white capsule.
              child: Material(
                type: MaterialType.transparency,
                child: SizedBox(
                  height: 66,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 5),
                    // Large system text up to 1.4×: the icon and a one-line label fit the 56 px tab.
                    child: MediaQuery.withClampedTextScaling(maxScaleFactor: 1.4, child: tabs),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _tab(BuildContext context, int i) {
    final on = i == currentIndex;
    final color = on ? TtColors.coral600 : TtColors.navy500;
    final icon = Icon(items[i].icon, fill: on ? 1 : 0, weight: iconWeight, color: color);
    final label = Text(
      items[i].label,
      maxLines: floating ? 1 : null,
      overflow: TextOverflow.ellipsis,
      style: context.type.caption.copyWith(
        fontSize: 13,
        color: color,
        fontWeight: on ? FontWeight.w600 : FontWeight.w500,
      ),
    );
    return Semantics(
      selected: on,
      button: true,
      label: items[i].label,
      excludeSemantics: true,
      child: InkWell(
        key: ValueKey('nav-${items[i].label}'),
        onTap: () => onTap(i),
        customBorder: floating ? const StadiumBorder() : null,
        child: floating
            // The tint fills the whole tab: icon and label.
            ? AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                height: 56,
                decoration: BoxDecoration(
                  color: on ? TtColors.coral50 : Colors.transparent,
                  borderRadius: TtRadii.pillRadius,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [icon, const SizedBox(height: 2), label],
                ),
              )
            : Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    width: 56,
                    height: 32,
                    decoration: BoxDecoration(
                      color: on ? TtColors.coral50 : Colors.transparent,
                      borderRadius: TtRadii.pillRadius,
                    ),
                    child: icon,
                  ),
                  const SizedBox(height: 4),
                  label,
                ],
              ),
      ),
    );
  }
}
