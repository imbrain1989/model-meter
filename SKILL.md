---
name: model-meter
version: 1.0.0
description: 大模型流量计 - 统计通过OpenClaw调用和接收的tokens，结合模型价格监督计费合理性
metadata: { "openclaw": { "emoji": "📊", "requires": { "bins": ["node"], "tools": ["memory"] }, "primaryEnv": "none" } }
---

# 大模型流量计 📊

**监控OpenClaw所有模型调用的tokens使用情况和计费成本**。

## 功能特点

- 🔍 **实时Token统计**：捕获所有模型调用的输入/输出tokens
- 💰 **成本计算**：基于各模型价格自动计算调用成本
- 📈 **使用趋势分析**：按模型、时间、用户维度分析使用情况
- ⚠️ **异常检测**：识别异常调用和潜在计费问题
- 📊 **可视化报告**：生成使用报告和成本分析
- 🔔 **智能告警**：成本超标或异常时及时通知
- 🔧 **多模型支持**：支持OpenAI、Anthropic、Google、小米Mimo等主流模型

## 核心功能

### 1. Token使用统计
- **输入Tokens**：Prompt tokens计数
- **输出Tokens**：Completion tokens计数  
- **总Tokens**：每次调用的总token数
- **Token效率**：输出/输入比率分析

### 2. 成本计算
- **按模型定价**：支持自定义各模型价格（$/1K tokens）
- **实时成本**：每次调用的精确成本计算
- **累计成本**：按日/周/月/年统计总成本
- **成本分布**：各模型成本占比分析

### 3. 计费监督
- **价格验证**：对比实际计费与预期价格
- **异常检测**：识别价格异常或计费错误
- **成本优化建议**：推荐性价比更高的模型选择

### 4. 使用分析
- **模型使用频率**：各模型调用次数统计
- **使用趋势**：时间序列分析
- **用户行为**：不同用户的使用模式
- **效率指标**：tokens/请求比率

## 快速开始

### 1. 安装技能
```bash
cd skills/model-meter
npm install
```

### 2. 配置模型价格
编辑 `config/model-prices.json`：
```json
{
  "openai/gpt-4": 0.03,
  "openai/gpt-3.5-turbo": 0.002,
  "anthropic/claude-3": 0.015,
  "google/gemini-pro": 0.0005,
  "xiaomi/mimo-v2-pro": 0.001,
  "longcat/LongCat-Flash-Thinking-2601": 0.0008
}
```

### 3. 启用监控
```bash
# 启用实时token统计
node scripts/enable-monitoring.js

# 查看当前使用情况
node scripts/report.js --period today
```

### 4. 设置告警阈值
```bash
# 设置每日成本上限（美元）
node scripts/set-alert.js --daily-limit 50

# 设置异常检测灵敏度
node scripts/set-alert.js --sensitivity high
```

## 数据格式

### Token记录格式
```json
{
  "timestamp": "2026-03-20T07:45:00Z",
  "model": "longcat/LongCat-Flash-Thinking-2601",
  "sessionId": "session_123",
  "userId": "ou_3b363dce9bb583f7ec9f822e2b7a7880",
  "request": {
    "promptTokens": 150,
    "promptCost": 0.00012
  },
  "response": {
    "completionTokens": 50,
    "completionCost": 0.00004
  },
  "totalTokens": 200,
  "totalCost": 0.00016,
  "duration": 2.5
}
```

### 统计报告格式
```json
{
  "period": "2026-03-20",
  "summary": {
    "totalTokens": 15000,
    "totalCost": 0.0125,
    "averageCostPerRequest": 0.0005,
    "requestCount": 25
  },
  "byModel": {
    "longcat/LongCat-Flash-Thinking-2601": {
      "tokens": 8000,
      "cost": 0.0064,
      "percentage": 53.3
    },
    "xiaomi/mimo-v2-pro": {
      "tokens": 7000,
      "cost": 0.0061,
      "percentage": 46.7
    }
  }
}
```

## 配置选项

### 模型价格配置
编辑 `config/model-prices.json`：
```json
{
  "default": 0.002,
  "models": {
    "openai/gpt-4": 0.03,
    "openai/gpt-3.5-turbo": 0.002,
    "anthropic/claude-3": 0.015,
    "google/gemini-pro": 0.0005,
    "xiaomi/mimo-v2-pro": 0.001,
    "longcat/LongCat-Flash-Thinking-2601": 0.0008
  },
  "customPrices": {
    "promotional": {
      "rate": 0.8,
      "models": ["xiaomi/mimo-v2-pro"]
    }
  }
}
```

### 告警配置
编辑 `config/alerts.json`：
```json
{
  "dailyLimit": 100,
  "weeklyLimit": 500,
  "monthlyLimit": 2000,
  "sensitivity": "medium",
  "notificationChannels": ["feishu"],
  "alertThresholds": {
    "costPerRequest": 0.01,
    "tokenEfficiency": 0.3,
    "modelSwitch": true
  }
}
```

### 存储配置
编辑 `config/storage.json`：
```json
{
  "type": "memory",
  "retentionDays": 90,
  "compression": true,
  "backupEnabled": true
}
```

## 管理命令

```bash
# 查看详细报告
node scripts/report.js --period today --format detailed

# 按模型分析
node scripts/report.js --model longcat/LongCat-Flash-Thinking-2601 --period week

# 成本分析
node scripts/report.js --cost-analysis --period month

# 异常检测
node scripts/detect-anomalies.js

# 导出数据
node scripts/export.js --format csv --period 2026-03-20

# 清理旧数据
node scripts/cleanup.js --days 30
```

## 文件结构

```
skills/model-meter/
├── SKILL.md              # 技能说明文档（本文件）
├── package.json          # 依赖配置
├── config/
│   ├── model-prices.json  # 模型价格配置
│   ├── alerts.json        # 告警配置
│   └── storage.json       # 存储配置
├── scripts/
│   ├── enable-monitoring.js # 启用监控
│   ├── report.js          # 生成报告
│   ├── detect-anomalies.js # 异常检测
│   ├── export.js          # 数据导出
│   ├── cleanup.js         # 数据清理
│   └── set-alert.js       # 设置告警
├── lib/
│   ├── token-counter.js   # Token计数逻辑
│   ├── cost-calculator.js # 成本计算
│   └── storage-manager.js # 存储管理
└── data/
    └── tokens/            # Token记录存储
```

## 告警类型

### 1. 成本超限告警
- **每日成本超限**：当日累计成本超过阈值
- **单次调用成本过高**：单次调用成本异常
- **模型成本异常**：某模型成本占比异常

### 2. 使用异常告警
- **Token效率过低**：输出/输入比率过低
- **请求频率异常**：调用频率突然变化
- **模型切换建议**：推荐更经济的模型

### 3. 计费异常告警
- **价格不匹配**：实际价格与配置价格不符
- **计费模式异常**：检测到异常计费模式
- **预算使用率**：预算使用进度提醒

## 集成方案

### 1. OpenClaw核心集成
在OpenClaw核心中添加token捕获钩子：
```javascript
// 在模型调用前后添加统计
const startTime = Date.now();
const tokenCount = await countTokens(prompt);
const response = await model.generate(prompt);
const completionTokens = await countTokens(response);
const cost = calculateCost(model, tokenCount, completionTokens);
storeTokenRecord(model, tokenCount, completionTokens, cost, startTime);
```

### 2. 飞书通知集成
```javascript
// 成本超限通知
if (dailyCost > dailyLimit) {
  await feishu.sendMessage({
    to: config.userId,
    message: `⚠️ 成本超限告警：今日累计成本 $${dailyCost}，超过阈值 $${dailyLimit}`
  });
}
```

### 3. 数据持久化
```javascript
// 使用OpenClaw memory工具存储数据
await memory.store({
  type: 'token_record',
  data: tokenRecord,
  timestamp: new Date().toISOString()
});
```

## 故障排除

### 1. Token计数不准确
**症状**：统计的tokens与实际不符

**解决方案**：
- 验证token计数算法
- 检查模型API返回的token信息
- 对比不同计数方法的结果

### 2. 成本计算偏差
**症状**：计算成本与实际计费不符

**解决方案**：
- 验证模型价格配置
- 检查是否有隐藏费用
- 确认计费模式（按token/按请求）

### 3. 性能影响
**症状**：启用监控后系统变慢

**解决方案**：
- 优化token计数算法
- 使用批量存储代替实时存储
- 调整统计频率

### 4. 数据丢失
**症状**：部分token记录缺失

**解决方案**：
- 检查存储系统状态
- 验证数据持久化逻辑
- 启用数据备份

## 最佳实践

### 1. 定期校准
- 每周校准一次模型价格
- 验证token计数准确性
- 检查告警配置合理性

### 2. 成本优化
- 根据使用报告选择性价比更高的模型
- 设置合理的告警阈值
- 定期审查异常调用

### 3. 监控策略
- 启用实时监控和告警
- 设置多层次告警（警告、严重、紧急）
- 定期生成使用报告

## 版本历史

- **v1.0.0** (2026-03-20)
  - 🎉 初始版本发布
  - ✨ 实时token统计和成本计算
  - 📊 多维度使用分析
  - ⚠️ 智能告警系统
  - 📱 飞书通知集成
  - 🔧 多模型价格支持
  - 💾 数据持久化和导出

## 许可证

MIT License

---

*📊 数据仅供参考，实际计费请以各模型官方账单为准。*