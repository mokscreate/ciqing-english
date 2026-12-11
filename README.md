# 词境 · English in Context

用一段连贯的故事，复习今天要记的英语单词。

**今日扫词 → 原著阅读 → 划词查句 → 间隔复习**

先快速看一遍当天的复习词，再读一节小说。正文里的目标词会标成紫色。读到生词时可以点开查词卡，读不懂一句话时再拖选查看翻译。

## 阅读体验

> The Time Traveller (for so it will be convenient to speak of him) was **expounding** a recondite matter to us.
>
> H. G. Wells · *The Time Machine*, Chapter I

<details>
<summary>查词 · expounding</summary>

**expound** /ɪkˈspaʊnd/　详细阐述，解释

这里指时间旅行者向大家讲解一个深奥的问题。原文的 *was expounding* 表示过去正在进行的动作。

</details>

<details>
<summary>查看整句译文</summary>

时间旅行者（为了方便，我们就这样称呼他）当时正在向我们阐述一个深奥的问题。

</details>

## 学习流程

| 功能 | 操作 |
| --- | --- |
| 今日扫词 | 每天最多 60 个词。先看英文，点开卡片再看释义，选择认识、模糊或忘记。 |
| 原著阅读 | 从在读书目取连续段落，在合适的位置融入复习词，保留情节和段落顺序。 |
| 划词查句 | 单击或选中单词看音标、释义和构词。按住鼠标拖选句内多个词，松开后整句高亮并显示译文。 |
| 收藏 | 单词加星后保留原句并纳入复习。句子收藏独立展示，点开英文再看译文。 |
| 练习与进度 | 按熟练度安排认词、填词、造句。支持跟读、复述、阅读理解和学习进度统计。 |

## 在本机体验

使用 Node.js 24 或更新版本和 npm。在项目根目录运行以下命令。

```sh
npm ci
npm run build
npm start -- -p 3217
```

打开 [词境主页](http://127.0.0.1:3217/studio)，也可以直接查看[内置示例课文](http://127.0.0.1:3217/lesson)。这些地址在本机服务启动后可用。

内置示例使用演示数据。接入墨墨后可读取自己的词本并同步收藏。查词、文章改编和智能点评等功能需要自行配置模型服务。相关设置在「我的」中。

## 开发与数据

- Next.js 15、React 19、TypeScript。运行 `npm test` 可验证记忆调度、词形匹配、划选翻译和收藏逻辑。
- 原著文本来自 [Project Gutenberg](https://www.gutenberg.org/)，按需下载。请遵守所在地适用的版权要求。
- 这是个人使用的本地应用。学习数据和本地配置保存在 `data/`，请勿上传此目录或 `.env.local`。
- 服务端需要可写的持久化存储。仓库内的 GitHub 页面可阅读项目介绍和示例，完整应用需启动 Next.js 服务。
