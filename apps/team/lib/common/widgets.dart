import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/models.dart';
import '../data/staff_api.dart';
import 'paged_list.dart';

/// Runs a change: says what went wrong, or [done]; true when it worked. Every list then loads again, also after a
/// failure (often someone else changed the same thing first).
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

/// Name and phone with Call and WhatsApp.
class PersonRow extends StatelessWidget {
  const PersonRow({super.key, required this.person, required this.label, this.onTap});
  final Person person;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Row(
      children: [
        Expanded(
          child: InkWell(
            onTap: onTap,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: t.caption.copyWith(color: TtColors.navy500)),
                Text(person.name, style: t.bodySemibold, maxLines: 1, overflow: TextOverflow.ellipsis),
                Text(showPhone(person.phone), style: t.listMeta),
              ],
            ),
          ),
        ),
        ContactButtons(phone: person.phone),
      ],
    );
  }
}

class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.phone});
  final String phone;

  @override
  Widget build(BuildContext context) {
    // Deleted accounts have no number to call.
    if (phone.replaceAll(RegExp(r'\D'), '').length < 10) return const SizedBox.shrink();
    return Row(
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
}

/// Filter chips in one scrolling row.
class FilterRow<T> extends StatelessWidget {
  const FilterRow({
    super.key,
    required this.options,
    required this.selected,
    required this.labelOf,
    required this.onChanged,
  });
  final List<T> options;
  final T selected;
  final String Function(T) labelOf;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) => Container(
    alignment: Alignment.centerLeft,
    child: SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, 0),
      child: Row(
        children: [
          for (final o in options)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: TtChip(label: labelOf(o), selected: o == selected, onTap: () => onChanged(o)),
            ),
        ],
      ),
    ),
  );
}

StatusPill driverPill(DriverInfo d) => switch (d.status) {
  'APPROVED' =>
    d.isOnline ? const StatusPill(StatusKind.online) : const StatusPill(StatusKind.verified, label: 'Approved'),
  'REJECTED' => const StatusPill(StatusKind.rejected),
  'ON_HOLD' => const StatusPill(StatusKind.paused, label: 'On hold'),
  _ => const StatusPill(StatusKind.pending),
};

StatusPill uploadPill(UploadState s) => switch (s) {
  UploadState.waiting => const StatusPill(StatusKind.pending, label: 'To review'),
  UploadState.verified => const StatusPill(StatusKind.verified),
  UploadState.rejected => const StatusPill(StatusKind.rejected),
  UploadState.missing => const StatusPill(StatusKind.offline, label: 'Not uploaded'),
};

StatusPill tripPill(String status) => switch (status) {
  'COMPLETED' || 'DELIVERED' => StatusPill(StatusKind.completed, label: status == 'DELIVERED' ? 'Delivered' : null),
  'CANCELLED' => const StatusPill(StatusKind.cancelled),
  'NO_DRIVERS' => const StatusPill(StatusKind.expired, label: 'No drivers'),
  'SCHEDULED' => const StatusPill(StatusKind.offline, label: 'Scheduled'),
  'SEARCHING' => const StatusPill(StatusKind.open, label: 'Searching'),
  'DRIVER_ASSIGNED' => const StatusPill(StatusKind.inProgress, label: 'Driver coming'),
  'DRIVER_ARRIVED' => const StatusPill(StatusKind.inProgress, label: 'At pickup'),
  _ => const StatusPill(StatusKind.inProgress, label: 'On trip'),
};

/// A driver in a list. Initials, not the photo: the API only has full-size files, too heavy for a list on mobile data.
class DriverCard extends StatelessWidget {
  const DriverCard({super.key, required this.driver, required this.onTap, this.footer});
  final DriverInfo driver;
  final VoidCallback onTap;

  /// Under the plate line, e.g. what waits for review.
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return TtCard(
      onTap: onTap,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          TtAvatar(initials: initialsOf(driver.name), size: 44),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(driver.name, style: t.listTitle, maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Text(
                  '${driver.vehicle.label} · ${driver.plate}',
                  style: t.listMeta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                if (footer != null) ...[const SizedBox(height: 6), footer!],
              ],
            ),
          ),
          const SizedBox(width: 8),
          driverPill(driver),
        ],
      ),
    );
  }
}

/// A sheet that asks for a text (a reason, a note), with one-tap [suggestions]. Null when dismissed.
Future<String?> askText(
  BuildContext context, {
  required String title,
  required String confirmLabel,
  String? hint,
  List<String> suggestions = const [],
  bool isRequired = true,
  bool isDanger = false,
}) => showModalBottomSheet<String>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (_) => _TextSheet(
    title: title,
    confirmLabel: confirmLabel,
    hint: hint,
    suggestions: suggestions,
    isRequired: isRequired,
    isDanger: isDanger,
  ),
);

class _TextSheet extends StatefulWidget {
  const _TextSheet({
    required this.title,
    required this.confirmLabel,
    this.hint,
    required this.suggestions,
    required this.isRequired,
    required this.isDanger,
  });
  final String title;
  final String confirmLabel;
  final String? hint;
  final List<String> suggestions;
  final bool isRequired;
  final bool isDanger;

  @override
  State<_TextSheet> createState() => _TextSheetState();
}

class _TextSheetState extends State<_TextSheet> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // The API takes 3 to 200 characters for a reason; an optional note may be left out.
    final length = _text.text.trim().length;
    final isOk = length <= 200 && (length >= 3 || (!widget.isRequired && length == 0));
    return Padding(
      padding: EdgeInsets.fromLTRB(
        TtSpacing.gutter,
        20,
        TtSpacing.gutter,
        16 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.title, style: context.type.h2),
            const SizedBox(height: 12),
            if (widget.suggestions.isNotEmpty) ...[
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final s in widget.suggestions)
                    ChoiceChip(
                      label: Text(s, softWrap: true, maxLines: 2),
                      selected: _text.text == s,
                      showCheckmark: false,
                      onSelected: (_) => setState(() => _text.text = s),
                    ),
                ],
              ),
              const SizedBox(height: 12),
            ],
            TtTextField(
              controller: _text,
              hint: widget.hint ?? 'Or write your own',
              maxLines: 3,
              textCapitalization: TextCapitalization.sentences,
              onChanged: (_) => setState(() {}),
              errorText: length > 200 ? 'At most 200 characters' : null,
            ),
            const SizedBox(height: 16),
            TtButton(
              label: widget.confirmLabel,
              variant: widget.isDanger ? TtButtonVariant.danger : TtButtonVariant.primary,
              onPressed: isOk ? () => Navigator.of(context).pop(_text.text.trim()) : null,
            ),
          ],
        ),
      ),
    );
  }
}
