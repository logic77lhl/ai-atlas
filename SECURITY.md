# 安全策略

## 报告漏洞

请不要公开开 issue。请通过本仓库 **Security → Report a vulnerability** 提交私密报告（GitHub Security Advisory），
或直接联系仓库所有者（GitHub 主页）。收到后会尽快确认并在修复后公开说明。

## 范围

本仓库是AI 概念地图（静态单页，零构建、零后端）。重点关注：

- `index.html` 前端脚本的注入 / XSS 问题
- 私有 Gist 同步逻辑（Token 读取、写入范围、清除是否彻底）
- 提交进仓库的凭据、Token 或个人信息泄露
- 依赖供应链与 GitHub Actions 工作流权限问题

不包含：概念内容的事实性或表述争议（欢迎开 issue 讨论）。

## 已知设计

- 仓库不含任何密钥；没有后端、没有构建、没有统计脚本。
- 可选的跨设备同步使用用户自己的私有 Gist：GitHub Token 只保存在本机浏览器 `localStorage`，不写入页面、不上传仓库，清除按钮会同时删除本地存储。
- 页面不接收、不渲染他人提交的内容。
