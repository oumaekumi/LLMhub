# 维护 LLMhub

这里沿用 [HardwareHub](https://github.com/oumaekumi/hardwarehub) 的静态资料库组织方式。Node.js 18 及以上即可构建和测试，无需安装依赖。

## 添加模型

```sh
node scripts/new.mjs models/hunyuan/example "模型名称"
```

- `catalog.json` 登记分组和系列。新增系列时，在 `models` 的 `categories` 数组中添加 `id`、`name`、`subtitle` 和 `summary`。分类与模型目录名使用小写字母、数字和短横线。
- 每个模型放在 `models/<系列>/<模型>/`。修改 `module.json` 的标题、摘要、日期、标签和章节入口。核对正文后再设置 `published` 为 `true`。草稿不出现在目录和搜索中，提交到公开仓库的源码仍然公开。
- 正文放在 `article.html`。普通文章用带有唯一 ID 的 section 编写，标题与导航由构建器生成。需要自定义交互视图时，可参考 [Hy4 flash](models/hunyuan/hy4-flash/) 的 `layout`、`shortcuts` 和 `compact`，在本专题脚本中处理视图切换与 `routes` 虚拟锚点。
- 可选的 `style.css` 和 `script.js` 仅在当前模型页加载。站点通用样式、搜索与主题控制在 `assets/site.css` 和 `assets/site.js`，封面 SVG 放在 `assets/<模型>/`。
- `shortcuts` 使用「标题、锚点」数组，`topics` 使用「标题、锚点、分组、说明、图标、检索词」数组，`links` 可增加搜索入口。所有锚点不含井号。`metrics` 是「数值、名称」数组，`cover` 为相对于仓库根目录的 SVG 路径。首页展示最近更新的模型，多篇发布后会列出全部模型。
- `offline` 填写唯一的 HTML 文件名，构建时内联站点和专题 CSS、JavaScript 及站标。离线交互所需图片与数据应直接嵌入正文或脚本。外部文献和目录链接仍需联网。
- 只有 Hy4 flash 设置 `legacyRoot`，用于兼容改版前的首页锚点。模型参数、代码引用和示例计算应分清来源、配置版本与估算假设。

## 构建与发布

```sh
node scripts/build.mjs
node --test
git status --short
```

构建器扫描已发布专题，生成站点首页、分组、系列、专题各层的 `index.html`、`downloads/` 离线文件和 README 目录。请修改源文件并重新构建。模板在 `scripts/library.mjs` 和 `scripts/build.mjs`，目录检查在 `scripts/catalog.mjs`。

用本地静态 HTTP 服务预览仓库根目录，检查搜索、深链接、手机布局与离线版。将源文件和生成文件一起提交到 `hy4flash` 分支，GitHub Pages 从分支根目录发布。取消发布或移动专题时，手动检查旧地址与生成文件，构建器不会主动删除文件。
