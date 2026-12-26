import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/models.dart';
import '../data/operator_api.dart';

/// Runs a change: says what went wrong, or [done]; true when it worked. What is on screen then loads again.
Future<bool> runAction(BuildContext context, WidgetRef ref, Future<void> Function() action, {String? done}) async {
  final refresh = ref.read(refreshProvider.notifier);
  try {
    await action();
    if (context.mounted && done != null) showTtSnack(context, done, success: true);
    return true;
  } on Exception catch (e) {
    if (context.mounted) showTtSnack(context, errorText(e));
    return false;
  } finally {
    refresh.bump();
  }
}

/// What to say about a failed call: the API's own message, else that the phone is offline.
String errorText(Object error) {
  if (error is ApiException) return error.message;
  if (error is OfflineException) return 'No internet. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

Future<void> openLink(BuildContext context, String url) async {
  final isOpen = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication).catchError((Object _) => false);
  if (!isOpen && context.mounted) showTtSnack(context, "Couldn't open it on this phone");
}

/// "+919876543210" → "+91 98765 43210".
String showPhone(String phone) {
  final d = phone.replaceAll(RegExp(r'\D'), '');
  if (d.length != 12 || !d.startsWith('91')) return phone;
  return '+91 ${d.substring(2, 7)} ${d.substring(7)}';
}

String initialsOf(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  return parts.take(2).map((p) => p.characters.first.toUpperCase()).join();
}

/// The driver's name, else their number.
String nameOf(DriverLink link) {
  final name = link.driver?.name ?? '';
  return name.isEmpty ? showPhone(link.phone) : name;
}

String tripsText(int n) => n == 1 ? '1 trip' : '${formatCount(n)} trips';

String hoursText(double hours) => formatMinutes((hours * 60).round());

/// [child] with the loaded value; a shimmer first, "Try again" when it failed. An older value stays while it loads
/// again or a reload fails.
class Loaded<T> extends StatelessWidget {
  const Loaded({super.key, required this.value, required this.onRetry, required this.builder});
  final AsyncValue<T> value;
  final VoidCallback onRetry;
  final Widget Function(T value) builder;

  @override
  Widget build(BuildContext context) {
    if (value.hasValue) return builder(value.requireValue);
    if (value.hasError) return LoadFailed(error: value.error!, onRetry: onRetry);
    return const LoadingList();
  }
}

class LoadingList extends StatelessWidget {
  const LoadingList({super.key});

  @override
  Widget build(BuildContext context) => SkeletonShimmer(
    child: ListView(
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.all(TtSpacing.gutter),
      children: [
        for (var i = 0; i < 6; i++)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: SkeletonBox(height: 84, radius: TtRadii.card),
          ),
      ],
    ),
  );
}

class LoadFailed extends StatelessWidget {
  const LoadFailed({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Notice(
    icon: error is OfflineException ? Symbols.wifi_off_rounded : Symbols.error_rounded,
    text: errorText(error),
    action: TtButton.secondary(label: 'Try again', expand: false, onPressed: onRetry),
  );
}

/// A centred icon and line for an empty or failed screen.
class Notice extends StatelessWidget {
  const Notice({super.key, required this.icon, required this.text, this.action});
  final IconData icon;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(TtSpacing.xxl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 44, color: TtColors.navy300),
          const SizedBox(height: TtSpacing.m),
          Text(
            text,
            textAlign: TextAlign.center,
            style: context.type.bodySmall.copyWith(color: TtColors.navy700),
          ),
          if (action != null) ...[const SizedBox(height: TtSpacing.l), action!],
        ],
      ),
    ),
  );
}

/// A tab's list: pull to refresh, and room for the last card. [empty] fills the screen when there is nothing.
class RefreshList extends ConsumerWidget {
  const RefreshList({super.key, required this.children, this.empty});
  final List<Widget> children;
  final Widget? empty;

  @override
  Widget build(BuildContext context, WidgetRef ref) => RefreshIndicator(
    onRefresh: () async {
      ref.read(refreshProvider.notifier).bump();
      await ref.read(linksProvider(Period.today).future).then<void>((_) {}, onError: (_) {});
    },
    child: empty != null && children.isEmpty
        ? LayoutBuilder(
            builder: (context, box) => ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [SizedBox(height: box.maxHeight, child: empty)],
            ),
          )
        : ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, TtSpacing.xl),
            children: children,
          ),
  );
}

class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.phone});
  final String phone;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      IconButton.filledTonal(
        tooltip: 'WhatsApp',
        style: IconButton.styleFrom(backgroundColor: TtColors.successTint, foregroundColor: TtColors.successText),
        onPressed: () => openLink(context, 'https://wa.me/${phone.replaceAll(RegExp(r'\D'), '')}'),
        icon: const Icon(Symbols.chat_rounded),
      ),
      const SizedBox(width: 4),
      IconButton.filledTonal(
        tooltip: 'Call',
        style: IconButton.styleFrom(backgroundColor: TtColors.coral50, foregroundColor: TtColors.coral600),
        onPressed: () => openLink(context, 'tel:$phone'),
        icon: const Icon(Symbols.call_rounded, fill: 1),
      ),
    ],
  );
}

StatusPill statePill(OperatorDriver d) => switch (d.state) {
  DriverState.onTrip => const StatusPill(StatusKind.inProgress, label: 'On trip'),
  DriverState.online => const StatusPill(StatusKind.online),
  DriverState.offline => const StatusPill(StatusKind.offline),
  DriverState.notApproved => switch (d.status) {
    'ON_HOLD' => const StatusPill(StatusKind.paused, label: 'On hold'),
    'REJECTED' => const StatusPill(StatusKind.rejected),
    _ => const StatusPill(StatusKind.pending, label: 'Not approved'),
  },
};

/// A driver in a list: name, a line under it, and their state (or [trailing]).
class DriverRow extends StatelessWidget {
  const DriverRow({super.key, required this.link, required this.meta, this.trailing, this.onTap});
  final DriverLink link;
  final String meta;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final d = link.driver;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            TtAvatar(initials: initialsOf(d?.name ?? ''), size: 44),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(nameOf(link), style: t.listTitle, maxLines: 1, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 2),
                  Text(meta, style: t.listMeta, maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            const SizedBox(width: 8),
            trailing ?? (d == null ? const SizedBox.shrink() : statePill(d)),
          ],
        ),
      ),
    );
  }
}

/// Numbers side by side: fares, trips, km.
class Figures extends StatelessWidget {
  const Figures({super.key, required this.items});
  final List<({String value, String label})> items;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Row(
      children: [
        for (final i in items)
          Expanded(
            child: Column(
              children: [
                FittedBox(child: Text(i.value, style: t.bodySemibold)),
                Text(i.label, style: t.caption.copyWith(color: TtColors.navy500)),
              ],
            ),
          ),
      ],
    );
  }
}
