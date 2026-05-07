# 学习进度本地网页（React 版本）

已按你的要求改为 **ReactJS 版本**，并继续保持 UI 与数据逻辑分离：

- `index.html`：页面入口
- `src/main.js`：React 挂载入口
- `src/App.js`：UI 组件与交互
- `src/model.js`：数据模型与存储同步逻辑
- `src/styles.css`：样式

## 技术选择（兼容 Windows 本地）

本版本使用 **浏览器 ESM + React CDN（esm.sh）**：
- 不需要安装 npm 包
- 不需要构建打包
- 本地可直接用静态服务器运行

> 建议用 Chrome / Edge。

## 运行方式

### 方式 1（推荐）
在项目目录执行：

```bash
python -m http.server 5173
```

然后打开：`http://localhost:5173`

### 方式 2
使用 VS Code Live Server 直接打开项目根目录。

## 功能

- 每日学习记录（主题、时长、内容、次日计划）
- 统计（总记录、打卡天数、总分钟、日均分钟）
- 删除/清空
- JSON 导入/导出
- 可选 JSON 文件自动同步（File System Access API）
