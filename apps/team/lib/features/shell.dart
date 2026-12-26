import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'driver_screen.dart';
import 'drivers_tab.dart';
import 'home_tab.dart';
import 'support_tab.dart';
import 'trips_tab.dart';
import 'verify_tab.dart';

enum TeamTab {
  home('Home', Symbols.home_rounded, null),
  verify('Verify', Symbols.fact_check_rounded, 'drivers.view'),
  drivers('Drivers', Symbols.groups_rounded, 'drivers.view'),
  trips('Trips', Symbols.route_rounded, 'trips.view'),
  support('Support', Symbols.support_agent_rounded, 'support.view');

  const TeamTab(this.label, this.icon, this.permission);
  final String label;
  final IconData icon;
  final String? permission;
}

/// The tabs this staff member's role may open, and where a notification tap leads.
class Shell extends ConsumerStatefulWidget {
  const Shell({super.key});

  @override
  ConsumerState<Shell> createState() => _ShellState();
}

class _ShellState extends ConsumerState<Shell> {
  TeamTab _tab = TeamTab.home;
  ReviewStage _stage = ReviewStage.documents;
  SupportView _support = SupportView.tickets;

  /// Tabs are built when first opened, then kept.
  final Set<TeamTab> _opened = {TeamTab.home};
  StreamSubscription<PushData>? _taps;

  @override
  void initState() {
    super.initState();
    final push = ref.read(pushProvider);
    if (push == null) return;
    _taps = push.taps.listen(_onPushTap);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final launch = push.takeLaunchTap();
      if (launch != null && mounted) _onPushTap(launch);
    });
  }

  @override
  void dispose() {
    _taps?.cancel();
    super.dispose();
  }

  void _onPushTap(PushData data) {
    final navigator = Navigator.of(context);
    switch (data['type']) {
      case 'review':
        final id = data['driverId'];
        if (id == null) return;
        navigator.popUntil((r) => r.isFirst);
        navigator.push(MaterialPageRoute<void>(builder: (_) => DriverScreen(id: id)));
      case 'ticket':
        navigator.popUntil((r) => r.isFirst);
        _open(TeamTab.support, support: SupportView.tickets);
      case 'sos':
        navigator.popUntil((r) => r.isFirst);
        _open(TeamTab.support, support: SupportView.sos);
    }
    ref.read(refreshProvider.notifier).bump();
  }

  void _open(TeamTab tab, {ReviewStage? stage, SupportView? support}) => setState(() {
    _tab = tab;
    _opened.add(tab);
    _stage = stage ?? _stage;
    _support = support ?? _support;
  });

  @override
  Widget build(BuildContext context) {
    final staff = ref.watch(staffProvider);
    final me = staff.value;
    if (me == null) {
      return Scaffold(
        body: SafeArea(
          child: staff.hasError
              ? LoadFailed(error: staff.error!, onRetry: () => ref.invalidate(staffProvider))
              : const Center(child: CircularProgressIndicator()),
        ),
      );
    }
    final tabs = [
      for (final t in TeamTab.values)
        if (t.permission == null || me.can(t.permission!)) t,
    ];
    final current = tabs.contains(_tab) ? _tab : TeamTab.home;
    return PopScope(
      canPop: current == TeamTab.home,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _open(TeamTab.home);
      },
      child: Scaffold(
        body: IndexedStack(
          index: tabs.indexOf(current),
          children: [for (final t in tabs) _opened.contains(t) ? _body(t, me) : const SizedBox.shrink()],
        ),
        bottomNavigationBar: tabs.length < 2
            ? null
            : TtBottomNav(
                items: [for (final t in tabs) TtNavItem(icon: t.icon, label: t.label)],
                currentIndex: tabs.indexOf(current),
                onTap: (i) => _open(tabs[i]),
              ),
      ),
    );
  }

  Widget _body(TeamTab tab, Staff me) => switch (tab) {
    TeamTab.home => HomeTab(
      staff: me,
      onReview: (stage) => _open(TeamTab.verify, stage: stage),
      onSupport: (view) => _open(TeamTab.support, support: view),
    ),
    TeamTab.verify => VerifyTab(stage: _stage, onStage: (s) => setState(() => _stage = s)),
    TeamTab.drivers => const DriversTab(),
    TeamTab.trips => const TripsTab(),
    TeamTab.support => SupportTab(
      view: _support,
      onView: (v) => setState(() => _support = v),
      canManage: me.can('support.manage'),
    ),
  };
}
