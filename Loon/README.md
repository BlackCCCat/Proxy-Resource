# Loon · BilibiliUnion

[安装 Loon 插件](https://raw.githubusercontent.com/BlackCCCat/Proxy-Resource/main/Loon/plugins/BilibiliUnion.lpx)

插件使用 Loon 3.5.1（Build 992）及以上版本的原生参数、Rewrite 和 Script 语法。启用 HTTPS 解密，避免同时启用覆盖同一批哔哩哔哩接口的插件。

在插件参数中可填写「视频标题词」「屏蔽创作者」「动态内容词」「搜索内容词」。多个词可用英文逗号、竖线或分号分隔。「动态内容词」也会匹配动态标题。动态最常访问默认为有直播时显示，创作中心默认隐藏，置顶评论广告过滤默认开启，日志默认只记录错误。

「优化评论区加载」和「空降助手」默认开启，可在插件参数中分别关闭。Loon 通过脚本同时获取播放进度及赞助片段，只有原始 gRPC 状态有效时才返回改写结果。播放器上看到「广告」章节后，可手动跳到该章节结束处。端口拦截由插件规则提供。

原生章节保留已有封面。新增章节在播放器请求封面时，才按章节起点裁出最接近的预览图。图片获取失败时显示原生占位图。封面缓存由模块脚本管理，参数和容量见[章节封面缓存](../Shared/README.md#章节封面缓存)。

[共用脚本与致谢](../Shared/README.md) · [Loon 官方脚本规范](https://nsloon.app/docs/Script/script_v2/)
