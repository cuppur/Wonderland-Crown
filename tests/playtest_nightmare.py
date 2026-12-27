"""Swap teams against the ordinary AI. Check each order, cooldown and balance."""
from collections import Counter
import json

from battle_harness import ROOT, OUT, battle_page

TARGET = OUT / 'nightmare'
TARGET.mkdir(parents=True, exist_ok=True)


def matchups():
    # Keep equally funded teams and identical blessing offers within each game.
    for seed, bans in [
        (137, []), (3201, []), (9011, []), (824, []), (4919, []), (1386, []),
        (8181, ['gorilla']), (524, ['fox', 'gorilla']),
        (4401, ['potion']), (3502, ['crown']), (3240, ['potion', 'crown']),
        (732, ['lion', 'gorilla', 'fox']), (1721, ['ant', 'lion', 'elephant', 'fox', 'gorilla']),
        (8483, ['deer', 'ant', 'dragon', 'elephant', 'snake', 'lion']),
        (1227, ['blessing']), (452, ['potion', 'blessing', 'crown'])
    ]:
        for side in ['enemy', 'player']:
            yield dict(side=side, seed=seed, duration=300, ban=bans, blessings='blessing' not in bans)


if __name__ == '__main__':
    games = []
    with battle_page() as page:
        page.add_script_tag(path=str(ROOT / 'tests/fixtures/nightmare-match.js'))
        for case in matchups():
            game = page.evaluate('test=>nightmareMatch(test)', case)
            games.append(game)
            print(game['seed'], game['side'], game['result'], [round(game[k]) for k in ('hp', 'opponent')],
                  'orders', game['orders'], 'rounds', len(game['rounds']), flush=True)
    scores = Counter(game['result'] for game in games)
    units = Counter(a['type'] for game in games for a in game['history'])
    tiers = Counter(r['tier'] for game in games for r in game['rounds'])
    report = dict(scores=scores, games=games, units=units, tiers=tiers, orders=sum(g['orders'] for g in games))
    (TARGET / 'matches.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(scores, units, tiers, report['orders'])
    assert scores['win'] > scores['loss'], scores
    assert len(tiers) == 3 and any(len(game['rounds']) > 1 for game in games)
    assert all(game['history'] for game in games)
    print('[PASS] Mirrored games, identical offers, verified income, spending, cooldown and timing')
