import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'trips_tab.dart';

/// One support ticket: read it, call the person, answer (they get a push) and move it on.
class TicketScreen extends ConsumerStatefulWidget {
  const TicketScreen({super.key, required this.ticket, required this.canManage});
  final Ticket ticket;
  final bool canManage;

  @override
  ConsumerState<TicketScreen> createState() => _TicketScreenState();
}

class _TicketScreenState extends ConsumerState<TicketScreen> {
  final _reply = TextEditingController();
  bool _isBusy = false;

  @override
  void dispose() {
    _reply.dispose();
    super.dispose();
  }

  Future<void> _save(String status) async {
    setState(() => _isBusy = true);
    final message = _reply.text.trim();
    final worked = await runAction(
      context,
      ref,
      () =>
          ref.read(staffApiProvider).updateTicket(widget.ticket.id, status, message: message.isEmpty ? null : message),
      done: status == 'RESOLVED' ? 'Ticket resolved' : 'Ticket updated',
    );
    if (!mounted) return;
    setState(() => _isBusy = false);
    if (worked) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final ticket = widget.ticket;
    final t = context.type;
    final canSeeTrip = ref.watch(staffProvider).value?.can('trips.view') ?? false;
    return Scaffold(
      appBar: TtAppBar(title: ticket.topic),
      body: ListView(
        padding: const EdgeInsets.all(TtSpacing.gutter),
        children: [
          TtCard(
            child: PersonRow(label: ticket.isDriver ? 'Driver' : 'Rider', person: ticket.user),
          ),
          const SizedBox(height: 12),
          TtCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (ticket.createdAt != null) Text(formatWhen(ticket.createdAt!), style: t.listMeta),
                const SizedBox(height: 4),
                SelectableText(ticket.description, style: t.bodySmall.copyWith(color: TtColors.navy900)),
                if (ticket.attachment != null) ...[
                  const SizedBox(height: 12),
                  ClipRRect(
                    borderRadius: TtRadii.cardRadius,
                    child: InteractiveViewer(
                      child: Image(
                        image: ref.read(staffApiProvider).file(ticket.attachment!),
                        errorBuilder: (_, _, _) => Text("Couldn't load the photo", style: t.bodySmall),
                      ),
                    ),
                  ),
                ],
                if (ticket.tripId != null && canSeeTrip)
                  TtButton.text(
                    label: 'See the trip',
                    icon: Symbols.route_rounded,
                    onPressed: () => Navigator.of(
                      context,
                    ).push(MaterialPageRoute<void>(builder: (_) => TripScreen(id: ticket.tripId!))),
                  ),
              ],
            ),
          ),
          if (ticket.reply != null) ...[
            const SizedBox(height: 12),
            TtCard(
              color: TtColors.coral50,
              borderColor: TtColors.coral100,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Our last reply', style: t.caption),
                  Text(ticket.reply!, style: t.bodySmall),
                ],
              ),
            ),
          ],
          if (widget.canManage) ...[
            const SizedBox(height: TtSpacing.l),
            TextField(
              controller: _reply,
              minLines: 3,
              maxLines: 6,
              maxLength: 1000,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(hintText: 'Reply (they get it as a notification)'),
            ),
            const SizedBox(height: TtSpacing.s),
            TtButton(
              label: ticket.status == 'RESOLVED' ? 'Send reply' : 'Resolve',
              loading: _isBusy,
              onPressed: () => _save('RESOLVED'),
            ),
            const SizedBox(height: TtSpacing.s),
            TtButton.secondary(
              label: ticket.status == 'RESOLVED' ? 'Open it again' : 'Keep in progress',
              onPressed: _isBusy ? null : () => _save('IN_PROGRESS'),
            ),
          ],
        ],
      ),
    );
  }
}
