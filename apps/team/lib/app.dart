import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import 'data/staff_api.dart';
import 'features/shell.dart';
import 'features/sign_in_screen.dart';

/// Sign-in while there is no session, else the tabs. A rejected token (expired, blocked, no longer staff) comes back
/// here from any screen.
class TeamApp extends ConsumerStatefulWidget {
  const TeamApp({super.key});

  @override
  ConsumerState<TeamApp> createState() => _TeamAppState();
}

class _TeamAppState extends ConsumerState<TeamApp> with WidgetsBindingObserver {
  final _navigator = GlobalKey<NavigatorState>();
  late final ApiSession _session = ref.read(apiClientProvider).session;
  StreamSubscription<PushData>? _received;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _session.tokenChanges.addListener(_onSession);
    _received = ref.read(pushProvider)?.received.listen((_) => ref.read(refreshProvider.notifier).bump());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _session.tokenChanges.removeListener(_onSession);
    _received?.cancel();
    super.dispose();
  }

  /// Back in the app after a while: what is on screen may be old.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _session.isLoggedIn) ref.read(refreshProvider.notifier).bump();
  }

  void _onSession() {
    if (!mounted) return;
    ref.invalidate(staffProvider);
    _navigator.currentState?.popUntil((r) => r.isFirst);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Tamil Taxi Team',
    debugShowCheckedModeBanner: false,
    theme: TtTheme.light(),
    themeMode: ThemeMode.light,
    navigatorKey: _navigator,
    home: _session.isLoggedIn ? const Shell() : const SignInScreen(),
  );
}
