import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/operator_api.dart';

/// The owner's (or company's) name that drivers see on an invite: asked once after the first sign-in, changed from
/// the account screen ([initial]).
class NameScreen extends ConsumerStatefulWidget {
  const NameScreen({super.key, this.initial});
  final String? initial;

  @override
  ConsumerState<NameScreen> createState() => _NameScreenState();
}

class _NameScreenState extends ConsumerState<NameScreen> {
  late final _name = TextEditingController(text: widget.initial);
  bool _isBusy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _isBusy = true);
    final isSaved = await runAction(context, ref, () => ref.read(operatorApiProvider).saveName(_name.text.trim()));
    if (!mounted) return;
    if (isSaved) ref.invalidate(operatorProvider);
    if (isSaved && widget.initial != null) return Navigator.of(context).pop();
    setState(() => _isBusy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final length = _name.text.trim().length;
    final isFirst = widget.initial == null;
    return Scaffold(
      backgroundColor: TtColors.surface,
      appBar: isFirst ? null : const TtAppBar(title: 'Your name'),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(TtSpacing.xl),
          children: [
            if (isFirst) ...[
              const SizedBox(height: TtSpacing.xl),
              Text("What's your name?", style: t.h1),
              const SizedBox(height: 4),
            ],
            Text(
              'Your own name or your company name. Drivers see it when you invite them.',
              style: t.bodySmall.copyWith(color: TtColors.navy500),
            ),
            const SizedBox(height: TtSpacing.xl),
            TtTextField(
              controller: _name,
              hint: 'Name',
              autofocus: true,
              textCapitalization: TextCapitalization.words,
              errorText: length > 60 ? 'At most 60 letters' : null,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: TtSpacing.xl),
            TtButton(
              label: isFirst ? 'Continue' : 'Save',
              loading: _isBusy,
              onPressed: length >= 2 && length <= 60 ? _save : null,
            ),
            if (isFirst)
              TextButton(onPressed: () => ref.read(operatorApiProvider).signOut(), child: const Text('Sign out')),
          ],
        ),
      ),
    );
  }
}
