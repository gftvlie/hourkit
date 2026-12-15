# HourKit ｜ 买好域名，一小时建站

**从一个域名和一句想法开始，做出第一版网站，交给自己的 GitHub 私有仓库和 Cloudflare 持续发布。**

HourKit 是一套中文建站工具，包含可离线打开的交互演示、Node.js 生成器、给编程助手用的 [SKILL.md](SKILL.md) 和客户项目专用的 GitHub Actions 工作流。适合个人创作者、小型团队和负责多个客户站点的工作室。

[体验入口](#三分钟体验) · [部署手册](docs/operations.md) · [每日更新实例](docs/editorial.md) · [安全与开源检查](SECURITY.md)

> **一小时指账号、DNS 和内容准备就绪后的操作目标。** 注册、身份验证、域名委派、证书签发、第三方审核与搜索收录可能需要更长时间。客户可以先只提供域名。涉及账号所有权和公开发布的步骤由持有人确认。

## 三分钟体验

**直接体验**　下载仓库并解压，打开 [demo/index.html](demo/index.html)。在「建站体验」里选择类型、修改域名和想法，生成首页草稿、SEO/GEO 建议和七天选题，下载 site.json。表单在本地运行，无需登录或模型密钥。GitHub 文件页展示源码，在本机打开即可交互。

**命令行体验**　使用 Node.js 22+。在独立工作副本运行以下命令。

```sh
npm ci
npm run demo
```

打开 [本机演示官网](http://127.0.0.1:4173/)。在第二个终端进入同一目录。如果已经将下载的 site.json 放入根目录，跳过下面的 init 命令。

```sh
npm run init -- --domain garden.example --name 一米花园 --type guide \
  --idea "在一平方米的阳台上，种出第一盆香草" \
  --audience "没有院子的种植新手" --timeZone Asia/Shanghai
npm run plan
npm run preview
```

打开 [本机客户站](http://127.0.0.1:4174/)。只有域名时运行 `npm run init -- --domain garden.example` 即可。初始化不会覆盖已有的 site.json。每个新客户请用独立工作副本。停止本地服务可按 Ctrl+C。

**让 AI 参与**　让编程助手读取根目录的 [SKILL.md](SKILL.md)，或将完整工具包作为名为 hourkit 的技能目录安装。可直接使用下面的需求。

> 使用 $hourkit 为 garden.example 做一个阳台种植指南。读者没有园艺经验，首要任务是判断阳台日照。先交付首页、两组具体问答、七天选题和可在手机查看的本地预览。把需要我核实的字段列出来，暂不公开发布。

CLI 用可编辑模板生成第一版。Skill 可结合已授权的材料继续写作、校对和调整页面。没有模型也可以构建和按日发布。程序不会凭空编造资质、交易数据或客户评价。

## 这一小时怎么安排

| 目标时间 | 建站者提供 | HourKit 执行 | 验收证据 |
| --- | --- | --- | --- |
| 00–10 分 | 已注册域名、账号授权 | 查询或创建 Cloudflare 区域并输出 NS | 持有人确认委派，区域 active |
| 10–30 分 | 可选想法、受众和获准使用的材料 | 生成首页、步骤、问答、隐私页、搜索建议与七日排期草案 | 手机和桌面预览，确认公开内容 |
| 30–45 分 | GitHub 和 Cloudflare 发布授权 | 创建独立私有仓库，部署 Workers 静态资源并绑定域名 | HTTPS 可用，生产页与构建版本一致 |
| 45–60 分 | Google 本人授权与 Analytics 账号 | 添加域名验证 TXT、提交 sitemap、创建或复用 GA4 网页数据流 | Search Console 已提交，访客同意后实测 GA4 |
| 每天 | 事先审好的文章与日期 | 定时构建，比较版本，发布到期内容 | Actions 运行记录、线上文章与站点地图 |

**没有账号也能开始。** 本地生成和预览不依赖云账号。上线前由客户自行注册 [GitHub](https://github.com/signup) 和 [Cloudflare](https://dash.cloudflare.com/sign-up)，保管验证及恢复方式。首次使用 Google 时还需完成 Google 登录、Analytics 账户开通及 API 授权。可以先发布网站，再接统计。详细权限、注册商设置和无 API 路线见 [操作指南](docs/operations.md)。

## 哪些项目适合做

| 应用 | 首版应回答的问题 | 后续更新 | 首选模板 |
| --- | --- | --- | --- |
| 城市周末指南 | 本周去哪，如何到达？ | 活动日期、场地通知、过期清理 | guide |
| 独立工具导航 | 什么工具适合我的预算？ | 价格、导出限制、替代产品 | tools |
| 社区维修服务 | 接哪些项目，送修前准备什么？ | 服务范围、时间、常见故障说明 | local |
| 摄影或手作工作室 | 哪个案例最接近我的需求？ | 授权作品、制作过程、合作须知 | studio |
| 小型软件产品 | 如何在十分钟内完成第一次使用？ | 版本记录、具体问题和兼容性 | guide |
| 播客资料站 | 本期讨论了什么，出处在哪里？ | 节目摘要、时间点和参考资料 | guide |
| 垂直行业资料库 | 哪份资料适合哪种情况？ | 来源修订、对比表、术语说明 | tools |
| 社区课程主页 | 适合谁，需要准备什么？ | 课程安排、课前清单和复盘 | local |

四种类型共享静态页面架构，侧重不同的内容和问题。支付、用户登录、预约数据库、动态库存和个人资料收集需要另行设计。当前生成器不存储访客表单。

## 从草稿到自动发布

1. 核实 site.json 中 headline、intro、steps、questions、站点时区和隐私说明。`npm run build` 生成禁止索引的本地 dist。`npm test` 运行离线测试，`npm run deploy -- --dry-run` 用 Wrangler 检查打包。
2. 依照 [部署手册](docs/operations.md) 准备本地授权。只有在确认内容可以公开后，才将站点顶层 approved 改为 true。下表均为真实外部操作，省略 `--apply` 仅显示操作目标。

| 执行位置 | 命令 | 外部影响 |
| --- | --- | --- |
| 工具包根目录 | `npm run zone -- --apply` | 查找或创建区域，打印域名服务器 |
| 工具包根目录 | `npm run github -- --repo garden-site --apply` | 创建并推送客户私有仓库，生成 `.hourkit/garden-site` |
| 客户仓库 | `npm ci` 后运行 `npm run github -- --enable --apply` | 写入专用 Secrets，设置域名，触发首次公开发布 |
| 客户仓库 | `npm run verify` | 只读核对生产页面与搜索文件 |
| 客户仓库 | `npm run google -- --search --analytics --apply` | 验证域名、提交 sitemap、配置统计并触发部署 |

3. 在客户仓库更新 posts，每篇单独审核。工作流默认在 main 推送后、手动触发时和每日 **01:17 UTC** 运行。无变化跳过上传，未来文章和未批准的文章不会进入网站。任务不会自动从互联网拼凑文章。看 [七天内容样例与 JSON 格式](docs/editorial.md)。

## 搜索与 AI 可见性

- 正文、问答和来源直接写入 HTML。构建同时生成 canonical、Open Graph、WebSite / Article 结构化数据、站点地图和 robots.txt。
- 正式站默认允许常规抓取和 OAI-SearchBot，单独阻止 GPTBot。其他爬虫遵循通用规则。Cloudflare 边缘策略可能另行拦截，需要核对实际访问结果。参阅 [OpenAI 爬虫用途](https://developers.openai.com/api/docs/bots)。
- llms.txt 是可选的阅读索引。改进答案的准确性、适用范围、可核实性与内链是 GEO 工作重点。参阅 [Google 的 AI 搜索指南](https://developers.google.com/search/docs/appearance/ai-features)。任何工具都不能替搜索引擎决定排名或让模型保证推荐。
- 没有 GA4 配置时页面不加载统计。配置后只在正式域名、HTTPS 且访客明确允许时加载。可在页脚更改选择。

## 成本与所有权

| 项目 | 低成本选择 | 什么时候可能付费 |
| --- | --- | --- |
| 域名 | 只需一个可控制 DNS 的域名 | 首年、续费及注册商附加服务 |
| 托管 | Cloudflare Workers 静态资源，起步使用适用的免费方案 | 动态能力、超出额度或升级方案，见 [官方计价](https://developers.cloudflare.com/workers/platform/pricing/) |
| 代码与自动化 | 客户自己的 GitHub 私有仓库 | Actions 每日构建消耗分钟数，参阅 [用量与计费](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| 内容 | 本机模板与审核排期 | 可选 AI、数据、图片授权和编辑时间 |

不要求购买独立服务器、数据库或模型订阅。首月建议检查构建分钟数、边缘服务用量与额度提醒。多客户使用时，每站独立仓库和凭据。私有代码仓库不等于私有网站。

## 仓库地图

- [交互演示](demo/index.html) 与 [离线生成逻辑](demo/kit.js) 共用一份输入结构。
- [页面生成](scripts/site.mjs)、[云端接口](scripts/providers.mjs)、[GitHub 自动化](scripts/github.mjs) 和 [Google 本机登录](scripts/oauth.mjs) 分离维护。
- [工作流模板](templates/publish.yml) 仅在创建客户站时安装到其 .github/workflows。工具包仓库自身不定时部署。
- [测试目录](test/) 覆盖审批、时区、转义、DNS 冲突和模拟 API。提交改进时请提供最小匿名用例、复现命令与验收结果。发布前按 [安全清单](SECURITY.md) 复核。
