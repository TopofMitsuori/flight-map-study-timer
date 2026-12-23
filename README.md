# Flight Map Study Timer（機内マップ風 勉強タイマー）

実在の航路を飛ぶ機内モニター風デザインで集中できる、ブラウザ完結型の勉強タイマーです。

## 主な機能
- **機内マップ風ビュー**: `広域` / `周辺` / `詳細` の3段階ズームと、`飛行データ` / `距離・時刻` 画面を自動で巡回表示
- **出発案内（反転フラップ式 / パタパタボード）**: 2000年代の空港案内板をイメージした路線選択画面（行き先・空港コード・距離・時間が1文字ずつ反転アニメーション）
- **自動出発カウントダウン**: 路線選択から20秒後に機内チャイムとともに自動で離陸（`▶ 出発` または `Space` キーで即時出発も可能）
- **自由設定・フライト記録**: 任意の出発／到着空港と勉強時間を指定でき、完了記録はブラウザの `localStorage` に保存（外部送信なし）

## ショートカットキー
- `Space` : 出発 / 一時停止
- `1` 〜 `5` : 表示画面切替（広域 / 周辺 / 詳細 / 飛行データ / 距離・時刻）
- `A` : 自動画面切替 ON/OFF
- `H` : ホーム（出発案内ボード）開閉
- `F` : 全画面表示
- `Esc` : ボードを閉じる

## 注意事項
- 航路・飛行高度・対地速度・外気温度・到着予定時刻は学習体験向けのシミュレーション値であり、実際の運航データではありません。
- 一部の短距離プリセット（`ITM → NGO` / `FUK → HIJ`）はポモドーロ／短時間集中向けの仮想ルートです。

## クレジット・ライセンス
- **地図ライブラリ**: [Leaflet](https://leafletjs.com/)（BSD-2-Clause License）
- **衛星地図タイル**: Powered by Esri | Sources: Esri, Maxar, Earthstar Geographics, GIS User Community
- **フォント**: Google Fonts — `BIZ UDGothic` / `Noto Sans JP` / `Inter`（SIL Open Font License 1.1）
- **出発チャイム効果音**: Wikimedia Commons `File:Airplane_Chime_Sound_Effect.ogg` by Sharelk（**CC0 1.0** Public Domain Dedication）
