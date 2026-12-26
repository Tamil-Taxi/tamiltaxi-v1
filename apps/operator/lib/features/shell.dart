import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/operator_api.dart';
import 'alerts_tab.dart';
import 'cars_tab.dart';
import 'drivers_tab.dart';
import 'home_tab.dart';
import 'map_tab.dart';
import 'name_screen.dart';

enum OperatorTab {
  home('Home', Symbols.home_rounded),
  map('Map', Symbols.map_rounded),
  cars('Cars', Symbols.directions_car_rounded),
  drivers('Drivers', Symbols.groups_rounded),
  alerts('Alerts', Symbols.notifications_rounded);

  const OperatorTab(this.label, this.icon);
  final String label;
  final IconData icon;
}

/// The five tabs; a first sign-in gives a name before them. Loads again every [_every] while the app is open.
class Shell extends ConsumerStatefulWidget {
  const Shell({super.key});

  @override
  ConsumerState<Shell> createState() => _ShellState();
}

class _ShellState extends ConsumerState<Shell> with WidgetsBindingObserver {
  static const _every = Duration(seconds: 30);

  OperatorTab _tab = OperatorTab.home;

  /// Tabs are built when first opened, then kept.
  final Set<OperatorTab> _opened = {OperatorTab.home};
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  void _start() {
    _timer?.cancel();
    _timer = Timer.periodic(_every, (_) => ref.read(refreshProvider.notifier).bump());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      ref.read(refreshProvider.notifier).bump();
      _start();
    } else if (state == AppLifecycleState.paused) {
      _timer?.cancel();
    }
  }

  void _open(OperatorTab tab) => setState(() {
    _tab = tab;
    _opened.add(tab);
  });

  @override
  Widget build(BuildContext context) {
    final operator = ref.watch(operatorProvider);
    if (!operator.hasValue) {
      return Scaffold(
        body: SafeArea(
          child: operator.hasError
              ? LoadFailed(error: operator.error!, onRetry: () => ref.invalidate(operatorProvider))
              : const Center(child: CircularProgressIndicator()),
        ),
      );
    }
    final me = operator.value;
    if (me == null) return const NameScreen();
    return PopScope(
      canPop: _tab == OperatorTab.home,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _open(OperatorTab.home);
      },
      child: Scaffold(
        body: IndexedStack(
          index: _tab.index,
          children: [
            for (final t in OperatorTab.values)
              if (!_opened.contains(t))
                const SizedBox.shrink()
              else
                switch (t) {
                  OperatorTab.home => HomeTab(me: me, onOpen: _open),
                  OperatorTab.map => const MapTab(),
                  OperatorTab.cars => const CarsTab(),
                  OperatorTab.drivers => const DriversTab(),
                  OperatorTab.alerts => const AlertsTab(),
                },
          ],
        ),
        bottomNavigationBar: TtBottomNav(
          items: [for (final t in OperatorTab.values) TtNavItem(icon: t.icon, label: t.label)],
          currentIndex: _tab.index,
          onTap: (i) => _open(OperatorTab.values[i]),
        ),
      ),
    );
  }
}
