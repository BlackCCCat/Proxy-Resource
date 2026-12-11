# BilibiliUnion 共用脚本

Surge、Loon 和 Stash 使用 [scripts](scripts/) 中的共用脚本。Egern 使用同目录下的 *bilibili.egern.js*，以原生 Egern API 读取请求和响应，公用同一套关键词、Protobuf、网页和皮肤处理源码。

- Sparkle 提供原始增强模块和 Protobuf 处理逻辑。[Sparkle](https://github.com/kokoryh/Sparkle) · [GPL-3.0](LICENSE.Sparkle)
- ElyDemiurge 的 Loon 插件提供关键词过滤设计。[Loon-Plugins](https://github.com/ElyDemiurge/Loon-Plugins/tree/main/bilibili)
- BiliFlashDrop 与 BilibiliSponsorBlock 提供赞助片段数据。[BiliFlashDrop](https://github.com/HSSkyBoy/BiliFlashDrop) · [服务端](https://github.com/BilibiliSponsorBlock/server)
- 皮肤脚本沿用 kokoryh 的 BoxJs 键名。[kokoryh/Script](https://github.com/kokoryh/Script/blob/master/js/bili-suit-diy.js)

## 重建与测试

在 Sparkle 基线提交 `d513a2eeab382c640ccd5d6ecd76e07c4828b1ed` 应用[源码补丁](sources/sparkle-bilibili.patch)，运行 `npm install`、`npm run generate`、`npx tsc --noEmit` 和 `npm run build`。从 Sparkle 的 `dist/` 复制与本目录 `scripts/` 同名的六个脚本。然后在 Proxy-Resource 根目录运行 `node --test Shared/tests/*.test.cjs`。
