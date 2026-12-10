# Cherry Studio Lite（纯净生图并发精简版）

基于 [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) 深度定制与物理瘦身的 **macOS 纯净 AI 绘画客户端**。去除了所有商业化登录/订阅推广与无关功能模块，专注解决生图高频痛点与第三方中转 API 多图并发问题。

## 下载安装 (macOS DMG)

前往 [**GitHub Releases 最新版本**](https://github.com/Doraemon148/cherry-studio/releases/latest) 下载对应芯片的安装包：

- **Apple Silicon (`M1 / M2 / M3 / M4`)**：下载 `*-mac-arm64.dmg`（约 167 MB）
- **Intel Mac (`x64`)**：下载 `*-mac-x64.dmg`（约 171 MB）

### macOS 首次打开说明

由于未绑定付费 Apple 开发者签名证书，拖入 `Applications`（应用程序）后首次打开如提示“已损坏，无法打开”，请在终端执行一次以下命令解除系统隔离属性：

```bash
# 直接安装时：
sudo xattr -rd com.apple.quarantine "/Applications/Cherry Studio.app"

# 若电脑中保留了原版、共存名称为 Cherry Studio 2 时：
sudo xattr -rd com.apple.quarantine "/Applications/Cherry Studio 2.app"
```

> **与原版共存提示**：定制版与原版默认共用本地配置目录，因此会自动继承已配置好的 API Key、中转地址、模型和历史图片；启动定制版前请先将原版彻底退出（`Cmd + Q` 及顶部状态栏图标退出），避免单实例锁唤醒原版窗口。

---

## 核心定制与优化

### 1. 真并发多图生成 & 后台多任务队列
- **客户端真并发拆分**：当 `生成数量 > 1` 时，客户端自动拆分为多个独立的 `n = 1` 并发请求（默认最大并发 4、数字 `Seed` 自动递增、单张失败不影响其余图片正常落盘），彻底解决各类第三方中转 / Codex API 忽略 `n` 参数导致“无论选几张最终只出 1 张图”的问题。
- **全模型开放 1～10 张滑块**：所有非放大类生图模型统一支持 `生成数量 (1-10)`，并修复参数弹窗直接关闭时数字输入未保存的问题。
- **后台连续排队生图**：生图过程中底部提示词输入框与发送按钮保持可用，支持边生图边继续提交新任务后台并发处理，也可随时单任务取消。

### 2. 纯净无商业化 & 极简全宽界面
- **零登录 / 零订阅干扰**：彻底移除首次启动登录引导、官方账号体系、会员订阅提醒、模型下拉框试用/订阅推广以及官方自动更新检查。
- **无左侧分类栏**：移除原版左侧多模块分类边栏，启动即全宽直达 **AI 绘画**；右上角仅保留 **文件/图片库** 与 **设置** 快捷入口。
- **精简设置菜单**：点开设置直达 **模型服务**，仅保留 **模型服务、默认模型、常用提示词、常规设置、显示设置、数据设置、快捷键、关于** 8 项实用配置。

### 3. 深度物理瘦身（体积直降约 50%）
- **完整保留生图核心协议栈**：100% 保留底层 `@cherrystudio/ai-core`、`sharp` 图像处理引擎以及 OpenAI / Codex / Gemini 中转兼容补丁。
- **物理剔除无关运行时**：彻底剥离内置 CLI 工具链（`bun` / `uv` / `mise` / `rg`）、`Cherry Computer Use.app`、本地语音/OCR/推理/沙箱/终端等大型原生模块，以及聊天、智能体、知识库、笔记、图表/文档预览等冗余前端分包，安装包由 ~330 MB 缩减至 ~167 MB，并关闭后台预热辅助窗口以降低内存占用。

---

## 自动构建与开源协议

- 推送代码至 `custom-lite` 分支（或手动触发 `.github/workflows/build-mac-dmg.yml`）将自动编译并发布 `arm64` 与 `x64` 双架构 `.dmg` 至 GitHub Releases。
- 本项目遵循原仓库 [AGPL-3.0 License](./LICENSE) 开源协议。
