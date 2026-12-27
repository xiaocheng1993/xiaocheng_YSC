# 三日不绝（洛雪音乐自定义源）

## 导入地址（只需这一个）

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/lossless.js
```

国内访问 GitHub 不稳时，把开头换成 jsDelivr 镜像：

```
https://cdn.jsdelivr.net/gh/xiaocheng1993/xiaocheng_YSC@main/lx-lossless/lossless.js
```

## 这是什么

改名「三日不绝」（版本 V.261227a，格式 V.+6位日期+abc）：**allinone（仓库音源整合）作主力，星澜、杰翔、fish_music、全豆要四条最稳的作备份**，合并成一个文件。
不再堆 17 条内置源——停更异常、混淆、远程代码执行、重复失效的都已剔除。

内部工作方式：

1. 五条源的代码各自独立运行，互不干扰；
2. 一层代理把它们各自的注册信息收拢，对外只暴露一个名为「三日不绝」的源；
3. 点歌时五条**同时并行竞速**，链接按 24bit > 无损 > 320k > 128k 打分，达到请求音质立即采用；
4. 先回来的低档链接只作保底，再给高档 7 秒宽限，实在没有高档就保证能播。

## 支持平台与音质

平台：QQ 音乐（tx）、网易云（wy）、酷狗（kg）、酷我（kw）、咪咕（mg）、汽水（qs）
音质：128k / 320k / flac / flac24bit

## 2026-12-22 实测结果

| 测试 | 结果 |
|---|---|
| 沙箱加载 | 无异常，六平台注册成功 |
| 腾讯「窝囊的前半生 - 灿哥」FLAC | 真 FLAC（`fLaC` 文件头），615ms 出链 |
| 网易「平凡之路 - 朴树」FLAC | 真 FLAC（`fLaC` 文件头），2.7s 出链 |
| 腾讯 320k / 网易 128k | 正常返回对应链接 |
| 安全扫描 | 无危险调用 |

## 自动更新

GitHub Actions 每天北京时间 03:00 自动同步五条上游音源（allinone 主力 + 四备份）到 `sources/`，重新合并生成 `lossless.js`。
只有结构校验通过的新版本才会覆盖；任一源失败就保留上一版可用文件，不会把好源改坏。

音源名「三日不绝」，版本 V.261227a（V.+6位日期+abc，当日再改版递增字母），`manifest.json` 记录详细构建信息与校验结果。

## 目录说明

- `lossless.js` —— 合并产物，即用户导入的唯一文件
- `sources/` —— 五条上游音源原件（allinone / 星澜 / 杰翔 / fish / 全豆要，自动同步）
- `tools/merge.js` —— 合并器
- `tools/update.js` —— 每日同步 + 合并
- `manifest.json` / `health.json` —— 版本与校验记录

## 安全声明

已排除社区中含恶意关机逻辑的「LX 独家音源」。当前合并文件不含 `eval`、`new Function`、`child_process`、`process.exit` 等危险调用。
