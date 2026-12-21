import 'package:flutter/material.dart';
import '../../api.dart';
import '../../format.dart';
import '../../theme.dart';
import 'svc_common.dart';
import 'service_detail.dart';

/// Bir turdagi xizmatlar ro'yxati (hudud bo'yicha; topilmasa — kengroq)
class ServiceListScreen extends StatefulWidget {
  final String cat, title;
  final Map place;
  const ServiceListScreen({super.key, required this.cat, required this.title, required this.place});
  @override
  State<ServiceListScreen> createState() => _ServiceListScreenState();
}

class _ServiceListScreenState extends State<ServiceListScreen> {
  List<Map<String, dynamic>> items = [];
  bool loading = true, wider = false;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final p = widget.place;
    final level = '${p['level'] ?? ''}';
    final q = <String, String>{'cat': widget.cat};
    if (level != 'all' && '${p['region'] ?? ''}'.isNotEmpty) q['region'] = '${p['region']}';
    if (level == 'district' && '${p['district'] ?? ''}'.isNotEmpty) q['district'] = '${p['district']}';
    var r = await Api.i.get('/api/services', q);
    var list = ((r['items'] as List?) ?? []).whereType<Map<String, dynamic>>().toList();
    var w = false;
    if (list.isEmpty && q.containsKey('district')) {
      q.remove('district');
      r = await Api.i.get('/api/services', q);
      list = ((r['items'] as List?) ?? []).whereType<Map<String, dynamic>>().toList();
      w = true;
    }
    if (!mounted) return;
    setState(() { loading = false; items = list; wider = w; error = r['ok'] == true ? null : '${r['error'] ?? 'Xatolik'}'; });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: items.isEmpty
                  ? ListView(padding: const EdgeInsets.all(32), children: [
                      const SizedBox(height: 80),
                      Text(error ?? 'Bu hududda hali yo\'q. Boshqa hududni tanlab ko\'ring.', textAlign: TextAlign.center, style: const TextStyle(color: AppColors.ink2)),
                    ])
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                      itemCount: items.length + (wider ? 1 : 0),
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (c, i) {
                        if (wider && i == 0) return const Text('Tumaningizda yo\'q — viloyat bo\'yicha:', style: TextStyle(color: AppColors.ink2));
                        return _card(items[wider ? i - 1 : i]);
                      },
                    ),
            ),
    );
  }

  Widget _card(Map<String, dynamic> it) {
    final photo = Api.i.abs(it['photo']?.toString());
    final open = it['open'] != false;
    final queue = int.tryParse('${it['queue'] ?? -1}') ?? -1;
    final min = int.tryParse('${it['minPrice'] ?? ''}');
    return Opacity(
      opacity: open ? 1 : 0.6,
      child: Material(
        color: AppColors.surface, clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: it['partner'] == true ? const BorderSide(color: Color(0xFFFFCC00), width: 1.5) : BorderSide.none),
        child: InkWell(
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ServiceDetailScreen(id: int.parse('${it['id']}')))),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              ClipRRect(borderRadius: BorderRadius.circular(12), child: SizedBox(width: 84, height: 84, child: photo.isEmpty
                  ? Container(color: AppColors.surface2, alignment: Alignment.center, child: Text(widget.title.split(' ').first, style: const TextStyle(fontSize: 30)))
                  : Image.network(photo, fit: BoxFit.cover, cacheWidth: 250, errorBuilder: (_, __, ___) => Container(color: AppColors.surface2)))),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Flexible(child: Text('${it['name']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15.5))),
                  if (it['partner'] == true) Padding(padding: const EdgeInsets.only(left: 6), child: pill('⭐️ Hamkor', const Color(0xFFFFF4C2), const Color(0xFF7A5B00))),
                ]),
                const SizedBox(height: 3),
                Text([placeText(it['region'], it['district']), '${it['address'] ?? ''}'].where((s) => s.isNotEmpty).join(' · '),
                    maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.ink2, fontSize: 13)),
                if (it['cats'] is List && (it['cats'] as List).length > 1)
                  Text('Yana: ${(it['cats'] as List).where((x) => '$x' != widget.cat).map((x) => shortName('$x', '$x')).join(', ')}',
                      maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.ink2, fontSize: 12.5)),
                const SizedBox(height: 6),
                Wrap(spacing: 6, runSpacing: 4, children: [
                  statusPill(open, '${it['hours'] ?? ''}'),
                  if (open && queue >= 0) pill(queue == 0 ? 'Navbat yo\'q' : 'Navbat: $queue', AppColors.brandSoft, AppColors.brand),
                ]),
                if (min != null && min > 0) Padding(padding: const EdgeInsets.only(top: 6), child: Text('${fmtNum(min)} so\'mdan', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
              ])),
            ]),
          ),
        ),
      ),
    );
  }
}
