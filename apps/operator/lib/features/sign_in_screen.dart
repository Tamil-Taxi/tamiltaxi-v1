import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/operator_api.dart';

/// Phone number, then the 6-digit code (WhatsApp first, SMS as the backup), like the rider and driver apps.
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  static const _resendAfter = 30;

  final _phone = TextEditingController();
  bool _isCodeSent = false;
  bool _isBusy = false;
  String? _error;
  int _shake = 0;
  int _wait = 0;
  Timer? _timer;

  String get _digits => PhoneInput.digitsOf(_phone.text);

  @override
  void dispose() {
    _timer?.cancel();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action, {VoidCallback? onError}) async {
    if (_isBusy) return;
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      await action();
    } on Exception catch (e) {
      if (mounted) {
        setState(() => _error = errorText(e));
        onError?.call();
      }
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _send() {
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(_digits)) {
      setState(() => _error = 'Enter a valid 10-digit mobile number');
      return Future.value();
    }
    return _run(() async {
      await ref.read(operatorApiProvider).requestCode(_digits);
      if (!mounted) return;
      _isCodeSent = true;
      _wait = _resendAfter;
      _timer?.cancel();
      _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
        setState(() => _wait--);
        if (_wait <= 0) timer.cancel();
      });
    });
  }

  /// The app then replaces this screen (OperatorApp listens to the session).
  Future<void> _verify(String code) =>
      _run(() => ref.read(operatorApiProvider).verifyCode(_digits, code), onError: () => setState(() => _shake++));

  void _changeNumber() {
    _timer?.cancel();
    setState(() {
      _isCodeSent = false;
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_isCodeSent,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) _changeNumber();
    },
    child: Scaffold(
      backgroundColor: TtColors.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(TtSpacing.xl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Image.asset('assets/brand/logo.png', height: 110),
                const SizedBox(height: TtSpacing.xl),
                ..._isCodeSent ? _code(context) : _number(context),
              ],
            ),
          ),
        ),
      ),
    ),
  );

  List<Widget> _number(BuildContext context) => [
    Text('Tamil Taxi Operator', style: context.type.h1, textAlign: TextAlign.center),
    const SizedBox(height: 4),
    Text(
      'Your cars, your drivers and their trips in one place',
      style: context.type.bodySmall.copyWith(color: TtColors.navy500),
      textAlign: TextAlign.center,
    ),
    const SizedBox(height: TtSpacing.xl),
    PhoneInput(controller: _phone, errorText: _error, onSubmitted: (_) => _send()),
    const SizedBox(height: TtSpacing.xl),
    TtButton(label: 'Get code', loading: _isBusy, onPressed: _send),
  ];

  List<Widget> _code(BuildContext context) {
    final t = context.type;
    return [
      Text('Enter the code', style: t.h1, textAlign: TextAlign.center),
      const SizedBox(height: 4),
      Text(
        'Sent to ${showPhone('+91$_digits')} on WhatsApp or SMS',
        style: t.bodySmall.copyWith(color: TtColors.navy500),
        textAlign: TextAlign.center,
      ),
      const SizedBox(height: TtSpacing.xl),
      OtpInput(onCompleted: _verify, hasError: _error != null, shakeTrigger: _shake),
      if (_error != null) ...[
        const SizedBox(height: TtSpacing.m),
        Text(
          _error!,
          style: t.bodySmallMedium.copyWith(color: TtColors.error),
          textAlign: TextAlign.center,
        ),
      ],
      const SizedBox(height: TtSpacing.xl),
      if (_isBusy)
        const Center(child: CircularProgressIndicator())
      else ...[
        TtButton.secondary(
          label: _wait > 0 ? 'Send again in ${_wait}s' : 'Send the code again',
          onPressed: _wait > 0 ? null : _send,
        ),
        TextButton(onPressed: _changeNumber, child: const Text('Change number')),
      ],
    ];
  }
}
