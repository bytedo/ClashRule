# ClashRule

个人 Clash 分流规则配置：subconverter 订阅模板 + 自维护规则集。

## 使用方法

把订阅模板地址填入订阅转换服务（subconverter / sub-web / 机场自带转换）:

```
https://raw.githubusercontent.com/bytedo/ClashRule/main/DefaultConfig.ini
```

模板内的 ruleset 一律指向本地镜像 `https://sub.wdao.de/ruleset/`（sg 上
`scripts/sync-rulesets.sh` 每日抓取刷新，含 ACL4SSR / vendor/bm7 / MetaCubeX mrs），
国内不再依赖 raw.githubusercontent。镜像不可用时，把对应 URL 换回
`https://raw.githubusercontent.com/bytedo/ClashRule/main/Rule/...`（自有规则）或上游原地址即可。
mihomo 原生（免转换）方案见 [bytedo/MihomoConfig](https://github.com/bytedo/MihomoConfig)。

ruleset 顺序即规则匹配优先级：广告拦截 → AI → 媒体 → 游戏 → 大厂服务 → 国内媒体 → 全球直连 → 通用代理 → 漏网之鱼。

## 配置文件（按场景选一个）

| 文件 | 定位 | 说明 |
|---|---|---|
| DefaultConfig.ini | 日常全能 | 广告拦截 + AI + 媒体 + 游戏 + 大厂 + 国内媒体全量分流 |
| PureConfig.ini | 纯净版 | 同 Default 但无广告拦截/应用净化，避免规则误杀（游戏、办公场景） |
| MediaConfig.ini | 媒体解锁版 | 媒体规则前置，Netflix/油管/国外媒体默认香港/台湾节点，追剧首选 |
| MiniConfig.ini | 极简版 | 仅 Telegram/Netflix/国外媒体 + 直连 + GFW，规则最少，适合路由器/低配设备 |

全部配置共用同一套 Rule/ 规则文件，切换配置不影响规则维护。

## 目录结构

```
├── DefaultConfig.ini           # 日常全能配置（默认）
├── PureConfig.ini              # 纯净版（无广告拦截）
├── MediaConfig.ini             # 媒体解锁版（默认香港/台湾节点）
├── MiniConfig.ini              # 极简版（弱设备）
├── fix_rules.js                # 规则维护脚本
├── scripts/                    # GitHub Actions 自动化脚本
│   ├── sync-upstream.js        # 上游规则同步（自动 PR）
│   ├── check-subscription.js   # ruleset URL 健康巡检（自动 issue）
│   └── check-domains.js        # 规则域名 DNS 死链检测（自动 issue）
├── Rule/
│   ├── AI.list                 # AI 服务代理（按服务商分类，含 Gemini 全家桶）
│   ├── Direct.list             # 直连域名与 IP 段
│   ├── ProxyDomain.list        # 强制代理的社区/论坛
│   ├── ProxyMedia.list         # 国外流媒体（Netflix/Disney+/Spotify 等）
│   ├── FakeLocation/
│   │   └── app.list            # 国内 App 反 IP 归属（Fake IP 直连）
│   └── vendor/bm7/             # blackmatrix7 归档快照（OpenAI/YouTube/Netflix/Steam 等 18 份，自维护）
```

## 自动化（GitHub Actions）

| Workflow | 触发 | 产出 |
|---|---|---|
| 规则检查 | push / PR | 校验规则合法性，坏规则直接拦截 |
| 上游规则同步 | 每周一 10:00 | 拉取 blackmatrix7 媒体分类，有新增自动开 PR（人工 review 后合并） |
| 订阅健康巡检 | 每天 14:00 | 巡检 ini 引用全部 ruleset URL，异常自动开 issue |
| 规则死域名检测 | 每周日 10:00 | 批量 DNS 解析规则域名，疑似失效自动开 issue |
| 自动发布 Release | 规则文件变更 | 自动打 tag + 中文 changelog |

自动化全部走 issue / PR 模式，不需要额外配置 token。

## 规则来源

| 来源 | 状态 | 用途 |
|---|---|---|
| 本仓库 `Rule/` | 自维护 | AI 分流、媒体/代理域名、国内 App 反 IP 归属 |
| `Rule/vendor/bm7/` | 自维护（2026-12 冻结） | blackmatrix7 归档后的 18 份应用级列表 |
| [ACL4SSR](https://github.com/ACL4SSR/ACL4SSR) | 活跃 | 广告拦截、应用净化、直连、GFW 列表 |
| [lwd-temp/anti-ip-attribution](https://github.com/lwd-temp/anti-ip-attribution) | 活跃 | 国内媒体反 IP 归属 |

`blackmatrix7/ios_rule_script` 已于 2026-10 归档，本项目把仍在用的 18 份列表冻结到
`Rule/vendor/bm7/` 并改为自维护；上游数据另有 [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)
每日构建 geosite/geoip（数据源自 blackmatrix7 + v2fly 社区库），可作 mihomo 原生规则源。

## 维护规则

添加/修改规则后，运行修复脚本（自动去重、清理被 SUFFIX 覆盖的冗余 DOMAIN、块内排序、更新规则数量）:

```bash
node fix_rules.js           # 修复并写回文件
node fix_rules.js --check   # 只检查不写回（CI 使用）
```

仓库已配置 pre-commit 钩子，提交时自动执行修复；GitHub Actions 会在 push 时校验规则合法性。

## 更新日志

- 2026-12-01: ruleset 全面切本地镜像；新增 mihomo 原生方案
  - 4 个 ini 的 34 个 ruleset URL 全部改为 `https://sub.wdao.de/ruleset/*`，转换不再依赖 raw.githubusercontent（转换服务与镜像同机，不引入新单点）
  - 镜像新增 `meta/*.mrs`（MetaCubeX meta-rules-dat 每日构建的 24 个 mihomo 原生规则集）供 [bytedo/MihomoConfig](https://github.com/bytedo/MihomoConfig) 使用
  - `fetch()` 加 0 字节守卫：上游返回空文件按失败处理
- 2026-12-01: 规则源去依赖（blackmatrix7 归档应对）
  - 把 4 个配置里引用的 18 份 blackmatrix7 列表冻结到 `Rule/vendor/bm7/`（含 GPL-2.0 LICENSE），ini 改指本仓库，上游归档不再影响配置可用性
  - `fix_rules.js`：`VALID_PREFIXES` 增加 `IP-ASN`；`DOMAIN-SUFFIX` 允许单标签 TLD（`.microsoft/.office/.youtube` 等真实顶级域）
  - `check-domains.js`：跳过 `Rule/vendor/`，避免上游历史域名产生死链噪音
  - `sync-rulesets.sh`：镜像的 bm7 来源改为抓本仓库 vendor 路径
- 2026-12-01: AI 规则扩充（144 → 180 条，新增 36 个海外 AI 服务，全部 DoH 核验存活）
  - Agent / 助手：Manus、T3 Chat、Warp、Blackbox AI、Glean、Harvey、Sierra、Decagon、Factory、Magic、Poolside、Hebbia、Aleph Alpha、MiniMax 国际版
  - 语音 / 音频：Sesame、Hume、Cartesia、Deepgram、AssemblyAI、Inworld、Boson（Higgs Audio）
  - 图像 / 音乐：Lovart、Riffusion
  - 数字人：D-ID、Tavus
  - 搜索 / Agent 工具链：Exa、Tavily、Firecrawl、E2B、Browserbase
  - 推理 / GPU 云 / 训练平台：Chutes、Nebius、Crusoe、CoreWeave、Weights & Biases、LangSmith
- 2026-10-17: AI 规则补充 + 死链检测修复
  - AI.list 新增 43 个海外 AI 服务域名（Lovable/Replit/Devin/Sourcegraph/Tabnine/Continue/Zed、Runpod/Vast.ai/Lambda/Modal/Cerebras/SambaNova/AI21/Voyage/Baseten/Anyscale/DeepInfra、Kling 国际版/Higgsfield/Hedra/LTX Studio/Captions/Descript/Gamma/Playground/Magnific/Krea/OpenArt、Speechify/Resemble/Play.ht/Vapi/Bland/Retell/Fish Audio、Genspark/Phind/Abacus/Dust/LangChain/Napkin/Venice），101 → 144 条，全部经 DNS 核验
  - 修正死链检测脚本逻辑：DOMAIN-SUFFIX 基域（nflximg.net/tiktokcdn.com 等）apex 常无 A 记录，改用 SOA/NS 判定存活，消除媒体/AI CDN 基域的大量误报；DOMAIN 精确主机仍严格要求 A/AAAA 记录
- 2026-08-09: 工程化改造
  - fix_rules.js 支持 --check 模式、智能冗余删除（SUFFIX 覆盖 DOMAIN 域名级匹配）、稳定排序
  - AI.list 补 groq/together/fireworks/lmarena/v0.dev/bolt.new/civitai，移入 huggingface（直连不可达）
  - Direct.list 删除失效 HF 直连、华为云 IP 段加注释
  - ProxyMedia 清理已停服的 hbonow.com；删除空文件 ProxyIP.list
  - 新增 Netflix 专属分组与 GitHub 分流；README/.gitattributes/CI 补齐
- 2026-08-07: 规则大优化（清理冗余/误伤、补充缺失服务、修复分组正则）
- 2026-08-07: 新增国内媒体反 IP 归属规则与全球直连规则

## 致谢

- https://github.com/ACL4SSR/ACL4SSR
- https://github.com/blackmatrix7/ios_rule_script （已归档；`Rule/vendor/bm7/` 为其快照，GPL-2.0）
- https://github.com/lwd-temp/anti-ip-attribution
