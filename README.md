# Craft Lab

桌面端 / Web 产品设计拆解、活界面批注与自有项目升级工作台（本体与研究数据双仓分离）。

## 双仓库架构

- **本体仓库 (`craft-lab`)**：工作台前端、同源 Live 代理服务、批注读写 API 与 CLI 脚本（不含私人研究案例，可随时独立分享或开源）。
- **数据仓库 (`craft-lab-studies`)**：私有研究案例与项目诊断数据（`rex/`、`ceave-web/`、`folio/` 等）。

启动时按以下优先级自动定位数据目录：
1. 环境变量 `CRAFT_LAB_STUDIES_DIR`
2. 同级目录 `../craft-lab-studies`（默认推荐）
3. 本仓库内 `./studies`（独立体验模式，已 gitignore）

## 快速开始

```bash
pnpm install
pnpm dev
# 访问 http://127.0.0.1:4330
```

## 常用 CLI（面向人类与 AI Agent）

```bash
pnpm study:context           # 列出所有案例与待处理批注数
pnpm study:context <slug>    # 导出单个案例完整上下文
pnpm study:inbox             # 查看全库待处理批注收件箱
pnpm study:new <slug> "名称"  # 新建拆解或升级案例
```
