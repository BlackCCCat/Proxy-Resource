# Egern · BilibiliUnion

[安装 Egern 模块](https://raw.githubusercontent.com/BlackCCCat/Proxy-Resource/main/Egern/modules/BilibiliUnion.yaml)

在 Egern 的模块设置中编辑环境变量。中文参数可设置动态列表、创作中心、置顶评论广告、日志等级、空降助手和四组关键词。多个词可用英文逗号、竖线或分号分隔。「动态内容词」也会匹配动态标题。安装后请启用 HTTPS 解密。

「空降助手」默认开启。Egern 的响应脚本读取原 `ViewProgress` 请求体中的视频编号和分 P 编号，再查询赞助片段。客户端未提供请求体时，视频按原有响应处理，播放器不会显示注入的章节。

Egern 保留评论响应清理。其公开脚本接口未提供回包时所需的 gRPC Trailers 转发，模块不提供 Surge 的「优化评论区加载」请求重发开关。端口拦截由模块规则提供。皮肤脚本可读取模块的 `env` 中与 BoxJs 同名的键，或读取 Egern 自己的脚本存储。

原生章节保留已有封面。新增章节在播放器请求封面时，才按章节起点裁出最接近的预览图。图片获取失败时显示原生占位图。封面缓存由模块脚本管理，参数和容量见[章节封面缓存](../Shared/README.md#章节封面缓存)。

[共用脚本与致谢](../Shared/README.md) · [Egern 官方脚本 API](https://egernapp.com/docs/javascript-api/)
