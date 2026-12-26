import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/operator_api.dart';

Future<void> showInviteSheet(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (_) => const _InviteSheet(),
);

class _InviteSheet extends ConsumerStatefulWidget {
  const _InviteSheet();

  @override
  ConsumerState<_InviteSheet> createState() => _InviteSheetState();
}

class _InviteSheetState extends ConsumerState<_InviteSheet> {
  final _phone = TextEditingController();
  bool _isBusy = false;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _invite() async {
    final digits = PhoneInput.digitsOf(_phone.text);
    if (_isBusy) return;
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(digits)) {
      setState(() => _error = 'Enter a valid 10-digit mobile number');
      return;
    }
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      await ref.read(operatorApiProvider).invite(digits);
      ref.read(refreshProvider.notifier).bump();
      if (!mounted) return;
      showTtSnack(context, 'Invite sent', success: true);
      Navigator.of(context).pop();
    } on Exception catch (e) {
      if (mounted) {
        setState(() {
          _error = errorText(e);
          _isBusy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        TtSpacing.gutter,
        20,
        TtSpacing.gutter,
        16 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Invite a driver', style: t.h2),
          const SizedBox(height: 4),
          Text(
            'Use the number they drive with. They accept it in the Tamil Taxi Driver app; after that you see their '
            'trips, fares, documents and where they are while online.',
            style: t.bodySmall.copyWith(color: TtColors.navy700),
          ),
          const SizedBox(height: TtSpacing.l),
          PhoneInput(controller: _phone, autofocus: true, errorText: _error, onSubmitted: (_) => _invite()),
          const SizedBox(height: TtSpacing.l),
          TtButton(label: 'Send invite', loading: _isBusy, onPressed: _invite),
        ],
      ),
    );
  }
}
