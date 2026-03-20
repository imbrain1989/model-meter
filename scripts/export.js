#!/usr/bin/env node

/**
 * 导出大模型流量计数据
 * 支持多种格式导出
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');
const { createObjectCsvWriter } = require('csv-writer');

class DataExporter {
  constructor() {
    this.storageManager = require(path.join(__dirname, '../lib/storage-manager.js'));
    this.dataDir = path.join(__dirname, '../data/tokens');
  }

  // 导出为CSV
  async exportCSV(data, outputPath, options = {}) {
    const header = [
      { id: 'timestamp', title: '时间戳' },
      { id: 'model', title: '模型' },
      { id: 'sessionId', title: '会话ID' },
      { id: 'userId', title: '用户ID' },
      { id: 'promptTokens', title: '输入Tokens' },
      { id: 'completionTokens', title: '输出Tokens' },
      { id: 'totalTokens', title: '总Tokens' },
      { id: 'totalCost', title: '总成本($)' },
      { id: 'duration', title: '响应时间(s)' }
    ];

    // 添加可选字段
    if (options.includeMetadata) {
      header.push(
        { id: 'metadata', title: '元数据' }
      );
    }

    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: header,
      encoding: options.encoding || 'utf8'
    });

    // 格式化数据
    const formattedData = data.map(record => {
      const row = {
        timestamp: new Date(record.timestamp).toLocaleString('zh-CN'),
        model: record.model,
        sessionId: record.sessionId,
        userId: record.userId,
        promptTokens: record.promptTokens,
        completionTokens: record.completionTokens,
        totalTokens: record.totalTokens,
        totalCost: record.totalCost.toFixed(6),
        duration: record.duration ? record.duration.toFixed(2) : ''
      };

      if (options.includeMetadata && record.metadata) {
        row.metadata = JSON.stringify(record.metadata);
      }

      return row;
    });

    await csvWriter.writeRecords(formattedData);
    return { success: true, count: formattedData.length };
  }

  // 导出为JSON
  async exportJSON(data, outputPath, options = {}) {
    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        recordCount: data.length,
        format: 'json',
        version: '1.0'
      },
      data: data
    };

    if (options.includeStats) {
      exportData.summary = this.calculateStats(data);
    }

    fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));
    return { success: true, count: data.length };
  }

  // 导出为Markdown报告
  async exportMarkdown(data, outputPath, options = {}) {
    const stats = this.calculateStats(data);
    const period = options.period || 'custom';
    
    let markdown = `# 大模型流量计报告 - ${period}\n\n`;
    markdown += `**生成时间**: ${new Date().toLocaleString('zh-CN')}\n\n`;
    
    // 摘要信息
    markdown += `## 📊 摘要统计\n\n`;
    markdown += `- **总Tokens**: ${stats.totalTokens.toLocaleString()}\n`;
    markdown += `- **总成本**: $${stats.totalCost.toFixed(6)}\n`;
    markdown += `- **请求次数**: ${stats.requestCount}\n`;
    markdown += `- **平均每次成本**: $${stats.averageCostPerRequest.toFixed(6)}\n\n`;

    // 按模型分布
    markdown += `## 🔍 按模型分布\n\n`;
    markdown += `| 模型名称 | Tokens | 成本($) | 请求次数 | 占比 |\n`;
    markdown += `|----------|--------|---------|----------|------|\n`;
    
    Object.entries(stats.byModel).forEach(([model, modelStats]) => {
      const percentage = ((modelStats.tokens / stats.totalTokens) * 100).toFixed(1);
      markdown += `| ${model} | ${modelStats.tokens.toLocaleString()} | ${modelStats.cost.toFixed(6)} | ${modelStats.requestCount} | ${percentage}% |\n`;
    });
    
    markdown += `\n`;

    // 效率指标
    markdown += `## ⚡ 效率指标\n\n`;
    markdown += `- **平均每请求Tokens**: ${stats.averageTokensPerRequest.toFixed(0)}\n`;
    markdown += `- **每Token成本**: $${stats.averageCostPerToken.toFixed(8)}\n`;
    markdown += `- **Token效率比**: ${(stats.tokenEfficiencyRatio * 100).toFixed(1)}%\n`;

    fs.writeFileSync(outputPath, markdown);
    return { success: true, count: data.length };
  }

  // 计算统计信息
  calculateStats(data) {
    if (data.length === 0) {
      return {
        totalTokens: 0,
        totalCost: 0,
        requestCount: 0,
        averageCostPerRequest: 0,
        averageTokensPerRequest: 0,
        averageCostPerToken: 0,
        tokenEfficiencyRatio: 0,
        byModel: {}
      };
    }

    const totalTokens = data.reduce((sum, record) => sum + record.totalTokens, 0);
    const totalCost = data.reduce((sum, record) => sum + record.totalCost, 0);
    const requestCount = data.length;
    const averageCostPerRequest = totalCost / requestCount;
    const averageTokensPerRequest = totalTokens / requestCount;
    const averageCostPerToken = totalCost / totalTokens;

    // 按模型分组
    const byModel = {};
    data.forEach(record => {
      if (!byModel[record.model]) {
        byModel[record.model] = {
          tokens: 0,
          cost: 0,
          requestCount: 0
        };
      }
      byModel[record.model].tokens += record.totalTokens;
      byModel[record.model].cost += record.totalCost;
      byModel[record.model].requestCount++;
    });

    // 计算token效率比
    const totalPromptTokens = data.reduce((sum, record) => sum + record.promptTokens, 0);
    const totalCompletionTokens = data.reduce((sum, record) => sum + record.completionTokens, 0);
    const tokenEfficiencyRatio = totalPromptTokens > 0 ? totalCompletionTokens / totalPromptTokens : 0;

    return {
      totalTokens,
      totalCost,
      requestCount,
      averageCostPerRequest,
      averageTokensPerRequest,
      averageCostPerToken,
      tokenEfficiencyRatio,
      byModel
    };
  }

  // 获取导出数据
  async getExportData(options) {
    const { period, model, startDate, endDate } = options;
    
    let data;
    
    if (startDate && endDate) {
      // 自定义日期范围
      const start = new Date(startDate);
      const end = new Date(endDate);
      data = await this.storageManager.queryByDateRange(start, end);
    } else if (period) {
      // 预定义周期
      data = await this.storageManager.queryByPeriod(period);
    } else {
      // 默认最近24小时
      const end = new Date();
      const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
      data = await this.storageManager.queryByDateRange(start, end);
    }

    // 按模型筛选
    if (model) {
      data = data.filter(record => record.model === model);
    }

    // 限制记录数
    if (options.limit) {
      data = data.slice(0, parseInt(options.limit));
    }

    return data;
  }
}

// 主函数
async function exportData(options) {
  console.log('📤 开始导出大模型流量计数据...');
  console.log('=' .repeat(50));

  try {
    const exporter = new DataExporter();
    
    // 获取数据
    const data = await exporter.getExportData(options);
    console.log(`📋 获取到 ${data.length} 条记录`);

    if (data.length === 0) {
      console.log('⚠️  没有数据可导出');
      return;
    }

    // 导出数据
    const result = await exporter[`export${options.format.toUpperCase()}`](
      data, 
      options.output,
      options
    );

    console.log('=' .repeat(50));
    console.log(`✅ 导出成功！`);
    console.log(`📄 文件: ${options.output}`);
    console.log(`📊 记录数: ${result.count}`);
    console.log(`📁 格式: ${options.format.toUpperCase()}`);

    // 显示统计信息
    const stats = exporter.calculateStats(data);
    console.log('');
    console.log('📈 导出数据统计:');
    console.log(`   总Tokens: ${stats.totalTokens.toLocaleString()}`);
    console.log(`   总成本: $${stats.totalCost.toFixed(6)}`);
    console.log(`   请求次数: ${stats.requestCount}`);

  } catch (error) {
    console.error('❌ 导出失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-export')
  .description('导出大模型流量计数据')
  .requiredOption('-o, --output <file>', '输出文件路径')
  .option('-f, --format <format>', '导出格式 (csv/json/markdown)', 'csv')
  .option('-p, --period <period>', '时间周期 (today/week/month/year)')
  .option('-s, --start-date <date>', '开始日期 (YYYY-MM-DD)')
  .option('-e, --end-date <date>', '结束日期 (YYYY-MM-DD)')
  .option('-m, --model <model>', '按模型筛选')
  .option('-l, --limit <count>', '限制记录数')
  .option('--include-stats', '包含统计信息 (JSON格式)')
  .option('--include-metadata', '包含元数据 (CSV格式)')
  .option('--encoding <encoding>', '文件编码', 'utf8')
  .action((options) => {
    exportData(options);
  });

program.parse();