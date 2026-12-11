# Cherry Studio Lite

基于 [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) 精简定制的 macOS 纯净 AI 生图客户端。

## 主要特点

- **纯净极简**：去除商业化登录/订阅与无关功能模块，打开即直达 AI 绘画。
- **多图并发**：支持单次多图并发生成与后台多任务连续排队，兼容各类第三方中转 API。
- **轻量瘦身**：精简冗余运行时与体积，降低磁盘与内存占用。
- **应用内更新**：支持从本仓库 GitHub Releases 直接检查并一键更新。

## 下载与首次打开

前往 [**GitHub Releases**](https://github.com/Doraemon148/cherry-studio/releases/latest) 下载对应芯片的安装包（Apple Silicon 选 `arm64.dmg`，Intel 选 `x64.dmg`）。

拖入「应用程序」后若首次打开提示“已损坏”，在终端执行一次即可：

```bash
xattr -cr "/Applications/Cherry Studio.app"
```

## 开源协议

遵循原项目 [AGPL-3.0 License](./LICENSE) 开源协议。
