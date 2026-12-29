# 快捷回复（`cecilia-quick-reply`）

[Cecilia](https://github.com/Wesley-Young/Cecilia) 外部插件：在输入框工具栏、`/qr` 触发菜单与命令面板中提供可自定义的常用快捷回复。

## 功能

- **工具栏浮层**：点击输入框工具栏中的快捷回复按钮选择常用语，支持在浮层内直接增删改。
- **`/qr` 触发补全**：在输入框输入 `/qr` 按关键字过滤快捷回复，支持插入或选中立即发送。
- **命令面板**：提供「插入首条快捷回复」快捷命令。
- **灵活发送策略**：可在设置中切换「点击直接发送」或仅插入输入框。

## 权限

| 权限         | 用途                                             |
| ------------ | ------------------------------------------------ |
| `chat:write` | 开启「点击直接发送」时向当前会话发送快捷回复消息 |

纯渲染进程插件，不包含主进程代码。

## 安装与更新

1. 在 [Releases](https://github.com/Wesley-Young/cecilia-quick-reply/releases) 下载 `quick-reply-<version>.zip`。
2. 打开 Cecilia **设置 → 插件 → 安装插件**，导入下载的 `.zip` 文件。
3. 本插件已在 `manifest.json` 中声明 GitHub Release 更新源，后续可在 Cecilia 插件页直接检查并更新。

## 开发与构建

```sh
pnpm install
pnpm dev         # 监听构建到 dist/，配合 Cecilia 开发者模式「链接开发目录」热重载
pnpm build       # 构建生产产物并打包 quick-reply-<version>.zip
pnpm typecheck   # TypeScript 类型检查
pnpm lint        # Biome 检查
```

## 发版

1. 同步更新 `manifest.json` 与 `package.json` 中的 `version`。
2. 提交并推送 `v<version>` 标签：

```sh
git tag v1.0.0
git push origin main v1.0.0
```

GitHub Actions 会自动校验版本与更新源声明，运行检查与构建，并将 `quick-reply-<version>.zip` 发布到 GitHub Release。

## 许可

[GPL-3.0-only](./LICENSE)
