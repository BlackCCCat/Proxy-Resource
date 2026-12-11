# BilibiliUnion 共用脚本

Surge、Loon 和 Stash 使用 [scripts](scripts/) 中的共用脚本。Egern 使用同目录下的 *bilibili.egern.js*，以原生 Egern API 读取请求和响应，共用同一套关键词、Protobuf、网页和皮肤处理源码。封面下载和裁图由独立脚本处理。

- Sparkle 提供原始增强模块和 Protobuf 处理逻辑。[Sparkle](https://github.com/kokoryh/Sparkle) · [GPL-3.0](LICENSE.Sparkle)
- ElyDemiurge 的 Loon 插件提供关键词过滤设计。[Loon-Plugins](https://github.com/ElyDemiurge/Loon-Plugins/tree/main/bilibili)
- BiliFlashDrop 与 BilibiliSponsorBlock 提供赞助片段数据。[BiliFlashDrop](https://github.com/HSSkyBoy/BiliFlashDrop) · [服务端](https://github.com/BilibiliSponsorBlock/server)
- 皮肤脚本沿用 kokoryh 的 BoxJs 键名。[kokoryh/Script](https://github.com/kokoryh/Script/blob/master/js/bili-suit-diy.js)
- 章节封面脚本使用 jpeg-js 的 JPEG 解码器。解码器版权归 notmasteryet（2011），jpeg-js 版权归 Eugene Ware（2014）。[jpeg-js](https://github.com/jpeg-js/jpeg-js) · [Apache-2.0](LICENSE.Apache-2.0) · [BSD-3-Clause](LICENSE.jpeg-js)

## 章节标记

空降助手按视频 BV 和分 P 的 CID 查询赞助片段。缓存未命中时，脚本并行查询 `bsb.prts.cc`、`bsb.yqu.moe` 和 `bsb.9612306.xyz`，每个请求的超时均为 1 秒。任一节点返回有效片段即开始合并。有效片段缓存 10 分钟，服务明确返回无匹配片段时缓存 1 分钟。若所有查询都失败，则继续返回原有的播放进度响应。节点来自 [BilibiliSponsorBlock 节点列表](https://github.com/BilibiliSponsorBlock/server_list)。

章节由哔哩哔哩 App 的原生播放器显示。全屏可在「章节」面板选取片段，非全屏是否显示标记或章节入口取决于 App 版本和播放模式。

## 章节封面缓存

原生章节有封面时直接使用原图。模块生成的正片和广告章节会指向本地拦截的封面地址。播放器请求图片时，脚本才从 B 站读取预览时间表和缩小后的拼图，按章节起点取最接近的一帧。对于常见的 16:9 拼图，封面最高为 160×90 像素。相邻章节在同一张拼图上时会一起裁出。播放进度响应无需等待图片获取或裁剪。

缓存由 BilibiliUnion 脚本控制，保存在当前代理客户端的本机脚本存储中。四端使用同一套规则。

| 内容 | 有效期 | 说明 |
| --- | --- | --- |
| 裁好的封面 | 24 小时 | 低分辨率回退图保存 5 分钟。最多 48 条且不超过约 512 KiB，容量不足时先移除较早写入的记录 |
| 预览时间表 | 10 分钟 | 保存最近一次查询的视频索引 |
| 获取失败 | 1 分钟 | 只记录当前章节的失败。若同批章节后来成功裁图，可补齐该封面 |

过期记录在下一次写入缓存时清理。索引和拼图的首次下载各设 1 秒超时。大图下载或解码失败时，改用最长边 96 像素的封面重试一次，重试最多等待 1.5 秒，所有下载共用 3.2 秒的封面处理时限。裁图结果不上传。

## 重建与测试

在 Sparkle 基线提交 `d513a2eeab382c640ccd5d6ecd76e07c4828b1ed` 应用[源码补丁](sources/sparkle-bilibili.patch)，运行 `npm install`、`npm run generate`、`npx tsc --noEmit` 和 `npm run build`。从 Sparkle 的 `dist/` 复制与本目录 `scripts/` 同名的八个脚本。然后在 Proxy-Resource 根目录运行 `node --test Shared/tests/*.test.cjs`。
