import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'ticket_screen.dart';
import 'trips_tab.dart';

enum SupportView {
  tickets('Tickets'),
  sos('SOS');

  const SupportView(this.label);
  final String label;
}

enum _TicketFilter {
  open('Open', 'OPEN'),
  inProgress('In progress', 'IN_PROGRESS'),
  resolved('Resolved', 'RESOLVED');

  const _TicketFilter(this.label, this.status);
  final String label;
  final String status;
}

class SupportTab extends ConsumerStatefulWidget {
  const SupportTab({super.key, required this.view, required this.onView, required this.canManage});
  final SupportView view;
  final ValueChanged<SupportView> onView;
  final bool canManage;

  @override
  ConsumerState<SupportTab> createState() => _SupportTabState();
}

class _SupportTabState extends ConsumerState<SupportTab> {
  _TicketFilter _filter = _TicketFilter.open;
  bool _isActiveOnly = true;

  @override
  Widget build(BuildContext context) {
    final api = ref.read(staffApiProvider);
    final isSos = widget.view == SupportView.sos;
    return Scaffold(
      appBar: const TtAppBar(title: 'Support', showBack: false),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, 0),
            child: TtSegmented<SupportView>(
              options: SupportView.values,
              labelOf: (v) => v.label,
              selected: widget.view,
              onChanged: widget.onView,
            ),
          ),
          if (isSos)
            FilterRow<bool>(
              options: const [true, false],
              selected: _isActiveOnly,
              labelOf: (a) => a ? 'Active' : 'All',
              onChanged: (a) => setState(() => _isActiveOnly = a),
            )
          else
            FilterRow(
              options: _TicketFilter.values,
              selected: _filter,
              labelOf: (f) => f.label,
              onChanged: (f) => setState(() => _filter = f),
            ),
          Expanded(
            child: isSos
                ? PagedList<SosAlert>(
                    key: const ValueKey('sos'),
                    query: _isActiveOnly,
                    load: (page) => api.sos(page, status: _isActiveOnly ? 'active' : null),
                    emptyIcon: Symbols.verified_user_rounded,
                    emptyText: 'No SOS alerts',
                    itemBuilder: (context, s) => _SosCard(sos: s, canManage: widget.canManage),
                  )
                : PagedList<Ticket>(
                    key: const ValueKey('tickets'),
                    query: _filter,
                    load: (page) => api.tickets(page, status: _filter.status),
                    emptyIcon: Symbols.task_alt_rounded,
                    emptyText: 'No ${_filter.label.toLowerCase()} tickets',
                    itemBuilder: (context, ticket) => _TicketCard(ticket: ticket, canManage: widget.canManage),
                  ),
          ),
        ],
      ),
    );
  }
}

class _TicketCard extends StatelessWidget {
  const _TicketCard({required this.ticket, required this.canManage});
  final Ticket ticket;
  final bool canManage;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return TtCard(
      padding: const EdgeInsets.all(12),
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => TicketScreen(ticket: ticket, canManage: canManage),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(ticket.topic, style: t.listTitle)),
              if (ticket.attachment != null) const Icon(Symbols.attach_file_rounded, size: 18, color: TtColors.navy500),
            ],
          ),
          const SizedBox(height: 4),
          Text(ticket.description, style: t.bodySmall, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 6),
          Text(
            [
              ticket.user.name,
              ticket.isDriver ? 'Driver' : 'Rider',
              if (ticket.createdAt != null) formatWhen(ticket.createdAt!),
            ].join(' · '),
            style: t.listMeta,
          ),
        ],
      ),
    );
  }
}

class _SosCard extends ConsumerStatefulWidget {
  const _SosCard({required this.sos, required this.canManage});
  final SosAlert sos;
  final bool canManage;

  @override
  ConsumerState<_SosCard> createState() => _SosCardState();
}

class _SosCardState extends ConsumerState<_SosCard> {
  bool _isBusy = false;

  Future<void> _run(Future<void> Function(StaffApi api) action, String done) async {
    setState(() => _isBusy = true);
    await runAction(context, ref, () => action(ref.read(staffApiProvider)), done: done);
    if (mounted) setState(() => _isBusy = false);
  }

  Future<void> _close({required bool isFalseAlarm}) async {
    final note = await askText(
      context,
      title: isFalseAlarm ? 'Close as a false alarm' : 'Mark as resolved',
      hint: 'What happened? (optional)',
      confirmLabel: isFalseAlarm ? 'False alarm' : 'Resolved',
      isRequired: false,
    );
    if (note == null || !mounted) return;
    await _run(
      (api) => api.closeSos(widget.sos.id, isFalseAlarm: isFalseAlarm, note: note.isEmpty ? null : note),
      'SOS closed',
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.sos;
    final t = context.type;
    final other = s.isDriver ? s.passenger : s.driver;
    return TtCard(
      borderColor: s.status == 'OPEN' ? TtColors.sos : TtColors.divider,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              switch (s.status) {
                'OPEN' => const StatusPill(StatusKind.rejected, label: 'Needs help now'),
                'ACKNOWLEDGED' => const StatusPill(StatusKind.inProgress, label: 'Being handled'),
                'FALSE_ALARM' => const StatusPill(StatusKind.offline, label: 'False alarm'),
                _ => const StatusPill(StatusKind.completed, label: 'Resolved'),
              },
              const Spacer(),
              if (s.createdAt != null) Text(formatWhen(s.createdAt!), style: t.listMeta),
            ],
          ),
          const SizedBox(height: 12),
          PersonRow(label: s.isDriver ? 'Driver asked for help' : 'Rider asked for help', person: s.user),
          if (other != null) ...[
            const SizedBox(height: 10),
            PersonRow(label: s.isDriver ? 'Rider' : 'Driver · ${s.plate}', person: other),
          ],
          const SizedBox(height: 10),
          Text('${s.pickup} → ${s.drop}', style: t.bodySmall),
          if (s.note != null) Text(s.note!, style: t.bodySmall.copyWith(color: TtColors.navy500)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              if (s.lat != null && s.lng != null)
                ActionChip(
                  avatar: const Icon(Symbols.location_on_rounded, size: 18),
                  label: const Text('Open map'),
                  onPressed: () =>
                      openLink(context, 'https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}'),
                ),
              if (ref.watch(staffProvider).value?.can('trips.view') ?? false)
                ActionChip(
                  avatar: const Icon(Symbols.route_rounded, size: 18),
                  label: const Text('Trip'),
                  onPressed: () =>
                      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => TripScreen(id: s.tripId))),
                ),
            ],
          ),
          if (widget.canManage && s.isActive) ...[
            const SizedBox(height: 10),
            if (s.status == 'OPEN')
              TtButton.danger(
                label: "I'm handling it",
                loading: _isBusy,
                onPressed: () => _run((api) => api.acknowledgeSos(s.id), "You're handling this SOS"),
              )
            else
              Row(
                children: [
                  Expanded(
                    child: TtButton.secondary(
                      label: 'False alarm',
                      onPressed: _isBusy ? null : () => _close(isFalseAlarm: true),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TtButton(label: 'Resolved', loading: _isBusy, onPressed: () => _close(isFalseAlarm: false)),
                  ),
                ],
              ),
          ],
        ],
      ),
    );
  }
}
