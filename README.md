# LLMhub

[在线资料库](https://oumaekumi.github.io/LLMhub/)　·　[模型目录](https://oumaekumi.github.io/LLMhub/models/)　·　[新增模型](CONTRIBUTING.md)

按模型系列组织中文交互图解。从架构总览进入层分布、注意力实验、张量形状和算子计算图。每个专题有独立网址与可选的单文件离线版。

<!-- catalog:start -->
| 分组 | 系列 | 专题 | 离线版 |
| --- | --- | --- | --- |
| [模型](https://oumaekumi.github.io/LLMhub/models/) | [腾讯混元](https://oumaekumi.github.io/LLMhub/models/hunyuan/) | [Hy4 flash](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/) | [下载](https://oumaekumi.github.io/LLMhub/downloads/Hy4-flash.html) |
<!-- catalog:end -->

## Hy4 flash

[架构总览](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/) · [IndexPool](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/#indexpool) · [滑动窗口](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/#swa) · [Engram](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/#engram) · [张量追踪](https://oumaekumi.github.io/LLMhub/models/hunyuan/hy4-flash/#trace)

依据 [腾讯模型说明](https://github.com/Tencent-Hunyuan/Hy4-flash/blob/main/README_CN.md)、[开源配置](https://huggingface.co/tencent/Hy4-flash/blob/main/config.json) 和 [Transformers 参考实现](https://github.com/huggingface/transformers/pull/50903/files)。分数与路由采用教学示例，张量形状和容量按配置推算。算子图交互参考 [Model Atlas](https://github.com/oumaekumi/model-architecture)，目录组织参考 [HardwareHub](https://github.com/oumaekumi/hardwarehub)。

## 本地构建

运行 `node scripts/build.mjs` 和 `node --test`。使用静态 HTTP 服务预览根目录，或直接打开 `downloads/Hy4-flash.html`。GitHub Pages 从 `hy4flash` 分支根目录发布。
