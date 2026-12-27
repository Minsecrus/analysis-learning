# 数学分析教程 · 自学读本

[在线阅读](https://minsecrus.github.io/analysis-learning/) · [下载离线读本](https://minsecrus.github.io/analysis-learning/analysis-learning.zip) · [级数乘法示例](https://minsecrus.github.io/analysis-learning/#/14.6)

全书按节组织。先读问题与例子，再按需展开推导，最后用自测检查理解。在线版和离线版使用同一份内容。

![实数和数轴示例](preview.png)

离线阅读时，请完整解压下载包，双击其中的 `index.html`。脚本、字体、图片和分节数据均在本地，阅读无需安装开发工具或开启服务。

## 阅读

- 选择小节后，可先读问题、例子和各个结论下的文字。点击框标题或箭头可展开推导，键盘可用 Enter 或空格。右侧的具体结论可以直接定位到相应内容。
- 在推导图中点选框可高亮相关关系，并从说明进入正文。手机上长公式可左右滑动，点击正文中的公式可查看大图及 LaTeX。
- 用 Ctrl+K、⌘K 或 / 搜索节号、名称、公式。左右方向键翻页。字号、收藏、已学小节和上次阅读的小节保存在当前浏览器允许的本地存储中。更换浏览器、移动文件或清除数据后，原进度可能无法读取。
- §1.1、§1.2、§14.6 和 §15.2 各有一个可调节的例子。§7.3、§16.3 保留原图中的拖动功能。

[查看推导示例](proof-preview.png) · [查看手机预览](mobile-preview.png)

## 内容和来源

本读本基于《数学分析教程·逐小节推导总括·随文图示版》整理，与常庚哲、史济怀《数学分析教程》的章、节对应。原图中的公式、图示与推导保留在分节文件。自学问题、导读、框内说明、例子和自测为配合阅读增写，未逐条对照纸质教材。

18 章及附录共 139 个小节，另含 19 张章图和 1 张全书图。页面通过本地脚本按需载入，搜索索引在首次打开搜索或收藏时载入。

## 黑白配色

页面、插图和推导图共用中性灰阶。颜色变量集中在 `src/reader.css` 开头。正文使用白底深色字，选中项通过底色、字重或边线标记。互动图中的空心点和实心点、方框、虚实线分别表示不同的数据。新图也应保证在黑白打印时能读懂。

原图文件中的颜色在构建时通过 `tools/build.py` 的 `svg_palette` 映射为灰阶。`figure_text` 同步调整原图中提到颜色的说明，保留了原始 HTML 片段以便核对。

## 编辑和重建

编辑源文件后再构建。直接改动 `reader/` 的文件会在重建时被覆盖。

| 位置 | 内容 |
| --- | --- |
| `content/1.json` 至 `18.json`、`A.json` | 每节的提问、导读、概念、例子、自测和答案。字段依次为 q、intro、key、example、ask、answer |
| `content/notes/` | 按章保存的框内说明。外层键为页号，内层键对应 data-node。全书图使用 B.json |
| `content/sections/` | 原推导与 SVG 公式，每页一个 HTML 片段 |
| `content/catalog.json`、`content/prerequisites.json` | 目录和前置小节 |
| `src/` | 阅读界面、样式、交互实验、图版资源 |
| `vendor/` | 本地依赖、字体与许可文件 |

在 JSON 文本中使用一对美元符号标出行内公式，并把反斜杠写成双反斜杠。构建需要 Python 3.10 或以上和 lxml。在工程目录运行以下命令。

```sh
python -m pip install -r requirements.txt
python tools/build.py
```

`tools/import_html.py` 只用于重新导入原版文件，会重写图版和分节源文件。正常更新读本无需重新导入。

本地构建完成后，打开 `reader/index.html` 即可预览。用 `python tools/package.py` 生成并校验完整离线压缩包。

在安装了 Node.js 的环境运行 `node tools/validate.js` 可检查新增公式语法及说明条目。运行 `node tools/audit.cjs` 还需 Playwright 和 Chrome，会离线遍历桌面及手机宽度下的自学页和图版，检查页面载入、逐框展开、自测、插图和布局。测试不核验数学论证本身。

安装 Chrome 和 Node.js 24 后，可运行以下命令复现部署检查。

```sh
npm ci --ignore-scripts
npm test
```

## 发布

推送到 `main` 后，[GitHub Actions](https://github.com/Minsecrus/analysis-learning/actions/workflows/pages.yml) 会从源码构建站点、检查公式与页面并打包。只有检查成功的版本才会发布到 GitHub Pages。发布根目录为 `reader/`，构建产物和 ZIP 不随源码提交。也可以在 Actions 页面手动运行发布流程。

## 字体和依赖

中文使用思源黑体 SC 可变字体的本地子集，内部名称为 Analysis Reader SC。西文字母和数字使用 Quicksand。公式沿用原版 SVG 或由 KaTeX 排印。依赖版本为 Vue 3.5.47 与 KaTeX 0.16.11，代码和数学字体分别附有 MIT 与 SIL OFL 许可，详见 `vendor/*-LICENSE.txt`。

若补充了子集尚未包含的汉字，可使用 [Adobe 思源黑体 SC 可变字体](https://raw.githubusercontent.com/adobe-fonts/source-han-sans/release/Variable/TTF/SourceHanSansSC-VF.ttf) 重新生成子集。需安装 Python 的 fonttools 和 brotli。此版使用的原始 TTF 的 SHA-256 为 `68f866374d8ff04d2103c5b2907f1cab2dbec91ac0fb6ad0b801c6db0c1faa80`。

```sh
python tools/font_subset.py "SourceHanSansSC-VF.ttf"
python tools/build.py
```
