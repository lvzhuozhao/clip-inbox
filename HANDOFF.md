# Clip Inbox 项目交接（2026-12-02）

## 当前状态

| 项 | 状态 |
|---|---|
| Obsidian 社区目录 | ✅ 已上架（版本 0.3.3，Review Passed） |
| GitHub 仓库 | ✅ 公开：https://github.com/lvzhuozhao/clip-inbox |
| Release | ✅ 0.3.3（tag 不带 v） |
| Gumroad Pro | ✅ 已发布 $29：https://zhuozhao.gumroad.com/l/ggpqq |
| 爱发电 | ⏳ 创作者认证审核中（5 个工作日内） |
| Obsidian 论坛 | ⏳ 账号冻结，等 staff 审阅 |
| V2EX | ❌ 需邀请码，跳过 |
| 即刻 | ✅ 已发 |
| 小红书 | ✅ 已发 |
| 知乎 / 少数派 | ⬜ 未发（内容已备好） |

## 关键文件

| 文件 | 用途 |
|---|---|
| `dev/licenses-batch.txt` | 100 个预生成 Pro 许可证（按 batch-0001 顺序发） |
| `dev/license-private.pem` | **签名私钥，绝不能泄露/提交** |
| `dev/sign-license.mjs` | 单笔签发：`node dev/sign-license.mjs 买家邮箱 365` |
| `dev/batch-licenses.mjs` | 批量生成许可证 |
| `dev/article-batch-cleanup.md` | 实测文章（真实数据：50 篇 / 77.6 秒） |
| `dev/cn-launch-posts.md` | 中文渠道稿 + 爱发电商品文案 |
| `dev/gumroad-copy.md` | Gumroad 商品页文案 |
| `ACTIVATION.md` | 买家激活说明（Gumroad 已上传） |
| `assets/` | 图标、封面、截图 |

## 下一步（按优先级）

1. **爱发电审核通过后**：开电铺，建 ¥99 一次性虚拟商品，人工发货（描述用 `dev/cn-launch-posts.md` 第四部分）
2. **论坛解冻后**：发英文帖（`dev/launch-posts.md`）
3. **知乎/少数派**：发布实测文章（`dev/article-batch-cleanup.md`）
4. **首单处理**：收到 Gumroad 订单 → 从 `licenses-batch.txt` 取一个许可证 → 邮件发给买家
5. **轮换 DeepSeek API key**（曾出现在截图里）

## 备忘

- 测试库：`vaults/clip-test`（3 篇真实剪藏）
- 批量测试库：`vaults/batch-test`（50 篇，已加摘要）
- 插件测试可随时重新打包：`node dev/bundle.mjs`
- 发布新版流程：改版本号 → bundle → 提交 → GitHub release（tag 不带 v）→ 目录 Check for new releases
