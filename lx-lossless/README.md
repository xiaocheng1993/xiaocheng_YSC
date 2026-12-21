# 洛雪无损聚合音源

自动拉取社区公益音源，**只保留实测能取到无损音频流（FLAC / FLAC 24bit）的成员**，不区分网易云 / QQ / 酷狗等平台来源。

## 导入（任选一条）

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/lossless.js
```

```
https://fastly.jsdelivr.net/gh/xiaocheng1993/xiaocheng_YSC@main/lx-lossless/lossless.js
```

导入后勾选启用，并把播放音质设为 **FLAC** 或 **FLAC 24bit**。只暴露无损档位，不会出现 320k / 128k 选项。

## 当前成员（2026-12-21）

| 音源 | 无损探测 | 署名 |
|---|---|---|
| gdstudio音乐源 | ✅ flac24bit | @author lx-music / @homepage https://github.com/lyswhut/lx-music-desktop |
| fish_music | ❌ 拉取失败: This operation was aborted | by 大鱼吃小鱼 |
| 墨澜音乐源 | ✅ flac24bit | by 墨澜 |
| K×H测试 | ❌ 无损探测失败（所有平台）: wy/flac24bit:err:timeout 8000ms | wy/flac24bit:err:timeout 8000ms | wy/flac24bit:err:timeout 8000ms | wy/flac:err:timeout 8000ms | wy/flac:err:timeout 8000ms | wy/flac:err:timeout 8000ms | tx/flac24bit:err:timeout 8000ms | tx/ | by K×H |
| stellarwave 星澜 | ✅ flac24bit | by 星澜团队 |
| 念心音源 | ❌ 无损探测失败（所有平台）: wy/flac24bit:unknown mcp.nianxinxz.com | wy/flac24bit:unknown mcp.nianxinxz.com | wy/flac24bit:unknown mcp.nianxinxz.com | wy/flac:unknown mcp.nianxinxz.com | wy/flac:unknown mcp.nianxinxz.com | wy/flac:unknown mcp.nianxinxz.c | by 念心 |
| Hei Music 聚合源 | ✅ flac24bit | by Hei |
| 杰翔聚合音源 | ✅ flac24bit | by 杰翔 |
| HYW 音乐源 | ❌ 拉取失败: HTTP 404 | HYWmusic 公益版 |
| Huibq 音源 | ❌ 拉取失败: fetch failed | Huibq/keep-alive |
| 长青音源 | ❌ 拉取失败: HTTP 404 | 长青SVIP音源 by 元力菌 |
| 全豆要聚合源 | ❌ 拉取失败: fetch failed | 全豆要 |
| HelloWorld 音源 | ✅ flac24bit | by hello world |

通过 6 个，未通过 7 个。未通过的不进入加载器。

## 自校验说明

`lossless.js` 启动时用 `lx.utils.crypto.md5` 校验内嵌成员快照与 `manifest.json` 中的 MD5 是否一致；不一致则停用全部成员。随后从 GitHub raw → jsDelivr → gh-proxy 依次拉取最新 manifest，按健康状态刷新可用成员。全部网络通道失败时回退到内嵌快照。

## 自动更新

每天北京时间 03:00 由 GitHub Actions 跑一次探测与重建；成员状态、哈希都没变化时不提交，不产生噪音。

## 合规

音源来自网络，版权归原作者所有，仅个人学习研究使用，**禁止商用**，测试后请于 24 小时内清除缓存。上游署名与主页信息完整保留在 `sources.json` 与 `manifest.json`。

已永久拉黑：LX 独家音源（含 `shutdown` 强制关机恶意逻辑）。
