# 部署、验收与恢复

适用范围为新注册、没有线上业务的根域，例如 garden.example。所有示例域名均保留用于演示，正式部署必须替换。脚本只配置一个主域，不自动接管 www、子域或已有业务。以下命令在 Node.js 22+、Git 及已登录的 [GitHub CLI](https://cli.github.com/) 环境中运行。

## 1 · 由域名持有人掌握账号

| 缺少的账号 | 持有人要做的事 | 完成后可交给工具 |
| --- | --- | --- |
| [GitHub](https://github.com/signup) | 注册、验证邮箱、配置双重验证与恢复方式。用 `gh auth login --web` 登录 GitHub.com 并运行 `gh auth setup-git` | 创建个人私有仓库、推送 main、配置 Actions Secrets 与变量 |
| [Cloudflare](https://dash.cloudflare.com/sign-up) | 注册验证、确认账户、选择合适方案、为目标资源授权 | 查询或创建 Zone，显示 NS，检查冲突，部署 Worker 和绑定域名 |
| [Google](https://accounts.google.com/signup) | 登录，首次使用时在 [Analytics](https://analytics.google.com/) 创建账户并自行接受条款。需要统计时记下数值账号 ID | 在既有账户中创建或复用 GA4 属性、网页数据流 |
| [Google Cloud](https://console.cloud.google.com/) | 启用所需 API，配置 OAuth 受众和桌面客户端，完成本人授权 | 验证域名、加入 Search Console、提交站点地图、连接 GA4 |

个人账号默认归客户。团队可由客户建立组织并邀请操作者，组织仓库需手动按下方说明配置。不要共用密码、验证码、恢复码或浏览器会话。账号没开好时先在本机预览。托管代运营应约定所有权、账单额度、转移和撤销日期。

## 2 · 域名与 Cloudflare

密钥通过系统密码管理器注入进程环境，避免写进代码、聊天、命令行参数和日志。默认不读取 .env。账户 ID 放在 `CLOUDFLARE_ACCOUNT_ID`，API 令牌放在 `CLOUDFLARE_API_TOKEN`。在 [API Tokens](https://dash.cloudflare.com/profile/api-tokens) 分开准备临时建区权限与日常发布权限。

- **建区**。需要账户内的 Zone 读取与创建权限。也可以先在控制台添加域名，选择免费方案，再改用仅限该 Zone 的令牌。脚本使用 [Create Zone](https://developers.cloudflare.com/api/resources/zones/methods/create/) 完整托管模式。核对账户计划，若出现付费提示请由持有人决定。
- **部署**。以 Cloudflare 的 Edit Cloudflare Workers 模板为起点，限定目标账户及域名，确保 Workers Scripts Edit、Workers Routes Edit、Zone Read、DNS 读取和自定义域名所需的 Zone 权限。以当前控制台和 403 对应的缺失权限为准。自动 DNS TXT 验证另需目标 Zone 的 DNS Edit。不要把全局 API Key、建区令牌或 Google 凭据存为日常部署密钥。
- **检查**。配置 site.json 后，在工具包根目录执行 `npm run zone -- --apply`。输出区域状态与分配的两条域名服务器。只在核实已有 A、AAAA、CNAME、MX、TXT、CAA、DNSSEC/DS 与邮件相关记录后，由持有人在注册商处完成 NS 委派。原站有业务时先做完整备份和迁移方案，避免直接切换。已有 Cloudflare 活跃区域无需重复换 NS。参阅 [完整托管流程](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)。
- **边界**。脚本不删除原 DNS 记录，不代改任意注册商设置。区域要显示 active。若已有冲突、未完成激活或证书待签发，保留成果并等条件满足后继续。检查 [Workers 自定义域名](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) 绑定和 TLS 状态。

## 3 · 首次发布

在工具包根目录确认 site.json 的域名、公开文字、时间区、链接和隐私说明。顶层 approved 设为 true 代表同意发布该站。每篇文章还有独立开关。以下操作分别创建私有仓库、绑定 Secrets 并启动公开部署。替换命令中的 garden-site 为客户选定的新仓库短名。

```sh
npm test
npm run deploy -- --dry-run
npm run github -- --repo garden-site --apply
cd .hourkit/garden-site
npm ci
git remote -v
npm run github -- --enable --apply
```

- 首次推送只复制生成器、运维说明、测试、工作流和整份 site.json。确认全部字段可交给仓库协作者。演示页、工具包历史与浏览器登录信息不会跟随。客户工作副本位于 `.hourkit/garden-site`，之后可单独克隆该私有仓库继续维护。
- GitHub CLI 需要创建私有仓库、推送工作流、写入仓库 Secrets/Variables 及触发 Actions 的权限。若建仓或推送中断，检查生成目录的 origin、远程私有性与提交记录，再从失败点恢复。不要直接重复创建。禁止向错误的远端写入密钥。
- `--enable` 会用当前环境更新两个同名 Cloudflare Secrets，设置变量 `HOURKIT_DOMAIN` 并触发 Publish site。运行前核实当前令牌为部署专用。后续 main 更新、手动点击 Run workflow 或每天 01:17 UTC 触发。**私有仓库中的正式网站仍然对公网开放。**
- 需要团队仓库时，由持有人新建空的私有仓库，将已生成的客户代码推送到 main，确认 origin。也可在 Settings → Secrets and variables → Actions 手动设置相同 Secrets 与变量，再运行工作流。无 GitHub 时可在配置好本地令牌后运行 `npm run deploy -- --apply`，此路径不提供远端备份和定时任务。
- Actions 发布前执行测试，核对域名和 DNS。release.txt 与本次产物摘要相同会跳过上传。空队列仍执行检查，消耗少量 Actions 时长。工作流运行时间可能延迟，详见 [GitHub 定时触发说明](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。

## 4 · 上线后接入 Google

在客户仓库运行 `npm run verify`，确认首页、隐私页、robots、sitemap、llms 和版本文件可访问。此检查只验证返回内容，另需核对 Cloudflare 证书和实际浏览器行为。

1. 在 Google Cloud 为项目启用 **Google Site Verification API**、**Google Search Console API** 和 **Google Analytics Admin API**。在 Google Auth Platform 设置 OAuth 应用、受众和测试用户。创建 [Desktop app 客户端](https://developers.google.com/identity/protocols/oauth2/native-app)，将下载的 JSON 放在仓库外。把环境变量 `GOOGLE_DESKTOP_CLIENT` 设为文件绝对路径。也可由受信任的本地工具提供短期 `GOOGLE_ACCESS_TOKEN`。
2. 域名验证时切换到目标域的 DNS 编辑令牌。执行 `npm run google -- --search --apply`。在本机打开终端给出的 Google 授权链接，范围为 siteverification 与 webmasters。程序只在回环地址临时接收回调。查找已验证资源，必要时新增 DNS TXT，然后 [验证所有权](https://developers.google.com/site-verification/v1/webResource/insert)、加入 sc-domain 资源并 [提交 sitemap](https://developers.google.com/webmaster-tools/v1/sitemaps/submit)。TXT 未传播时保留记录，稍后重跑。成功后也不要删除验证记录。
3. 在客户仓库确认统计披露及访客同意流程已获批准。将 `GA_ACCOUNT_ID` 设为 Analytics 数字账户 ID，运行 `npm run google -- --analytics --apply`。授权 analytics.edit，按域名匹配或创建 [GA4 属性](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/properties/create) 并按 HTTPS 根地址匹配 [网页数据流](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/properties.dataStreams/create)。测量 ID 作为 `GA_MEASUREMENT_ID` 仓库变量触发重新部署。此 ID 在正式站可见。已有不同名称的属性时，优先手动配置已有测量 ID，避免重复计数。两个操作也可合并为 `npm run google -- --search --analytics --apply`。
4. 不使用 API 时，在 [Search Console](https://search.google.com/search-console/) 手动添加域名、完成 DNS 验证、提交 /sitemap.xml。在 Analytics 创建网页数据流，填写上述仓库变量并手动运行工作流。GA 与 Search Console 分别接入，未自动建立两个产品间的报表关联。

## 5 · 验收、排期与回滚

- **站点**。检查 Actions 成功记录和实际域名，手机浏览正文与问答，确认未知路径为 404。核对首页 canonical、robots、sitemap、来源和 JSON-LD。首次发版可能已上传但 HTTPS 尚未生效，先查 Workers 控制台再重跑 verify。
- **统计**。用新的浏览器窗口检查拒绝前后均无 GA 请求，允许后在实时报告观察一次浏览。页脚可撤回。按实际数据处理方式补充隐私说明，检查 GA 增强型衡量和数据保留选项。避免在 URL 或页面中携带敏感数据。
- **搜索**。在 Search Console 查看站点地图状态和网址检查。核对 Cloudflare AI Crawl Control、托管 robots 与 WAF 是否阻止搜索机器人。仅针对目标爬虫调整规则，无需关闭站点整体防护。抓取许可与实际收录分开记录。
- **日更**。更新 site.json 的 posts。只发布 approved 为 true 且 date 不晚于站点当地日期的文章。更改时间可编辑 .github/workflows/publish.yml 的 cron。每周检查剩余排期、失效来源与费用。定时任务不自动获取第三方文章。
- **暂停**。在 Actions 禁用工作流并检查进行中的运行。删除 HOURKIT_DOMAIN 可阻止后续部署。撤销或轮换专用令牌。隐藏仓库或停用工作流不会下线已有站点。
- **恢复**。用 Git revert 撤销有问题的提交并重新发布。紧急时先在 Workers 回滚到可用版本，暂停调度，随后同步修复 main，防止下次构建覆盖回滚。若凭据泄露，先撤销再清理历史和构建日志。交接时移除临时协作者，客户自行保存恢复方式。
