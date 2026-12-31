import 'package:flutter/widgets.dart' hide Text;

import '../tr.dart';

/// Text that wraps into even lines, like CSS `text-wrap: balance`: laid out at the narrowest width that keeps the
/// same number of lines, so no line ends with one lonely word at any screen width or text size.
class BalancedText extends StatefulWidget {
  const BalancedText(this.text, {super.key, required this.style, this.textAlign});
  final String text;
  final TextStyle style;
  final TextAlign? textAlign;

  @override
  State<BalancedText> createState() => _BalancedTextState();
}

class _BalancedTextState extends State<BalancedText> {
  // Bundled fonts can finish loading after the first frame: measure again then, as Text itself does.
  void _fontsChanged() => setState(() {});

  @override
  void initState() {
    super.initState();
    PaintingBinding.instance.systemFonts.addListener(_fontsChanged);
  }

  @override
  void dispose() {
    PaintingBinding.instance.systemFonts.removeListener(_fontsChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final text = context.tr(widget.text);
    final scaler = MediaQuery.textScalerOf(context);
    final direction = Directionality.of(context);
    // Measure with the style Text will draw with (it merges the inherited default style).
    final drawn = DefaultTextStyle.of(context).style.merge(widget.style);
    return LayoutBuilder(
      builder: (context, c) {
        int lines(double width) {
          final painter = TextPainter(
            text: TextSpan(text: text, style: drawn),
            textDirection: direction,
            textScaler: scaler,
          )..layout(maxWidth: width);
          final count = painter.computeLineMetrics().length;
          painter.dispose();
          return count;
        }

        var width = c.maxWidth;
        final count = lines(width);
        if (count > 1) {
          var narrow = width / 2;
          for (var i = 0; i < 12; i++) {
            final mid = (narrow + width) / 2;
            if (lines(mid) > count) {
              narrow = mid;
            } else {
              width = mid;
            }
          }
        }
        return SizedBox(width: (width + 1).clamp(0, c.maxWidth), child: RawText(text, style: drawn, textAlign: widget.textAlign));
      },
    );
  }
}
