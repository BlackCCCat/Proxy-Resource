# Stash · BilibiliUnion

[安装 Stash 覆写](https://raw.githubusercontent.com/BlackCCCat/Proxy-Resource/main/Stash/overrides/BilibiliUnion.stoverride)

使用支持覆写「参数」表单及脚本解压 API 的新版 Stash，并启用 HTTPS 解密。可在参数页设置「视频标题词」「屏蔽创作者」「动态内容词」「搜索内容词」。多个词可用英文逗号、竖线或分号分隔。「动态内容词」也会匹配动态标题。动态最常访问默认为有直播时显示，创作中心默认隐藏，置顶评论广告过滤默认开启，日志默认只记录错误。

「空降助手」默认开启。Stash 通过临时随机请求头配对同一条哔哩哔哩 `ViewProgress` 请求和响应。该请求头发送给哔哩哔哩，只包含随机配对值。章节查询按视频 BV 和分 P 的 CID 匹配，命中后可在播放器手动跳转。关闭「空降助手」可停用配对和查询。

Stash 保留评论响应清理。其公开脚本接口未提供回包时所需的 gRPC Trailers 转发，覆写不提供 Surge 的「优化评论区加载」请求重发开关。端口拦截由覆写规则提供。

原生章节保留已有封面。新增章节在播放器请求封面时，才按章节起点裁出最接近的预览图。图片获取失败时显示原生占位图。封面缓存由模块脚本管理，参数和容量见[章节封面缓存](../Shared/README.md#章节封面缓存)。

[共用脚本与致谢](../Shared/README.md) · [Stash 官方覆写规范](https://stash.wiki/en/configuration/override)
