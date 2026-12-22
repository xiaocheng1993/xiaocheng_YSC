# 洛雪音源（三条实测可用链路 · 每日自动同步）

## 当前版本：v3.1（2026-12-22）

爸爸点名的项目我全部下载、加载、并真实取链测了一遍。结论是：**单独一条源不可靠，所以我保留三条能出链的源，让你同时导入、互为备用。**

## 三条导入地址（建议三条都导入并启用）

**① 杰翔聚合音源 v2.4.9 —— 腾讯 FLAC 主力**

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/lossless.js
```

**② fish_music v1.10.0 —— 网易 FLAC 主力**

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/fish.js
```

**③ 星澜聚合音源 v4.0.2 —— 腾讯 FLAC 备用**

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/xinglan.js
```

国内访问 GitHub 不稳时，把开头的 `https://raw.githubusercontent.com/` 换成 `https://cdn.jsdelivr.net/gh/` 即可。

> **重要：洛雪会缓存已导入的脚本。** 请先把旧源删除，再逐条导入上面三条；只点“更新”可能还是旧缓存。

## 实测结果（2026-12-22）

| 音源 | 实测结果 |
|---|---|
| 杰翔聚合音源 | 你提到的「窝囊的前半生 - 灿哥」→ 真实 FLAC，39.4 MB，分段播放正常 |
| fish_music | 「平凡之路 - 朴树」→ 真实 FLAC，64 MB，标题/歌手元数据核对一致；腾讯给 4.3 MB m4a 可播链接 |
| 星澜聚合音源 | 「窝囊的前半生 - 灿哥」→ 真实 FLAC，39.4 MB，备用链路可用 |
| 长青 | 注册源为空，无法取链 |
| 非常刀 | 注册成功，但所有后端均失败 |
| HelloWorld | 注册成功，但所有 API 超时/失败 |
| 星海 | 腾讯上游 503、网易接口无音频 |
| 裤佬 / QDY | 依赖的 `175.27.166.236` 返回 302 到空地址，跟随跳转后 404 |
| Huibq / 玉宁熙 | 上游域名解析失败 / 无可用地址 |

## 安全

全部三个脚本都做了危险调用扫描，未发现 `eval` / `new Function` / `child_process` / `process.exit` / `require('fs')`。仓库里已下架曾有恶意关机逻辑的 LX 独家音源，不要导入它。

## 自动更新

每天北京时间 03:00 自动从上游拉取三源最新版本，结构校验通过才覆盖；任一源失败只保留上一版可用文件，不影响其他源。检查结果写入 `health.json`。
