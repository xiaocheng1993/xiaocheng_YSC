# 犬子无损聚合音源（洛雪音乐自定义源）

## 导入地址（只需这一个）

```
https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/lossless.js
```

国内访问 GitHub 不稳时，把开头换成 jsDelivr 镜像：

```
https://cdn.jsdelivr.net/gh/xiaocheng1993/xiaocheng_YSC@main/lx-lossless/lossless.js
```

## 这是什么

v4.0.1 起，**星澜、杰翔、fish_music 三条实测可用的社区音源已合并成一个文件**。
你只需要导入上面一个地址，不用再导入三条、也不用手动切换。

内部工作方式：

1. 三条源的代码各自独立运行，互不干扰；
2. 一层代理把它们各自的注册信息收拢，对外只暴露一个名为「犬子无损聚合 v4.0.1」的源；
3. 点歌时按平台优先级依次尝试内部各源，**谁先返回有效直链就用谁**；
4. 请求无损（flac / flac24bit）时，优先采用带 FLAC 特征的链接，避免用 mp3 冒充；实在没有无损就退而求其次保证能播。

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

GitHub Actions 每天北京时间 03:00 自动同步三条上游音源到 `sources/`，重新合并生成 `lossless.js`。
只有结构校验通过的新版本才会覆盖；任一源失败就保留上一版可用文件，不会把好源改坏。

版本号与更新日期会显示在音源名称里（「犬子无损聚合 v4.0.1」），`manifest.json` 记录详细构建信息与校验结果。

## 目录说明

- `lossless.js` —— 合并产物，即用户导入的唯一文件
- `sources/` —— 三条上游音源原件（自动同步）
- `tools/merge.js` —— 合并器
- `tools/update.js` —— 每日同步 + 合并
- `manifest.json` / `health.json` —— 版本与校验记录

## 安全声明

已排除社区中含恶意关机逻辑的「LX 独家音源」。当前合并文件不含 `eval`、`new Function`、`child_process`、`process.exit` 等危险调用。
