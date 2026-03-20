#!/usr/bin/env node

/**
 * 生成大模型流量计报告
 * 支持按时间、模型、用户等维度分析
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');

// 报告生成器类
class ReportGenerator {
  constructor() {
    this.storageManager = require(path.join(__dirname, '../lib/storage-manager.js'));
    this.costCalculator = require(path.join(__dirname, '../lib/cost-calculator.js'));
    this.dataDir = path.join(__dirname, '../data/tokens');
  }

  // 获取时间段内的数据
  async getDataForPeriod(period) {
    const now = new Date();
    let startDate, endDate;

    switch (period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000 - 1);
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        endDate = now;
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
        break;
      default:
        if (period.match(/^\d{4}-\d{2}-\d{2}$/)) {
          startDate = new Date(period + 'T00:00:00.000Z');
          endDate = new Date(period + 'T23:59:59.999Z');
        } else {
          throw new Error('无效的日期格式，请使用 today/week/month/year 或 YYYY-MM-DD');
        }
    }

    return this.storageManager.queryByDateRange(startDate, endDate);
  }

  // 生成摘要报告
  generateSummary(data) {
    if (data.length === 0) {
      return {
        totalTokens: 0,
        totalCost: 0,
        requestCount: 0,
        averageCostPerRequest: 0,
        byModel: {}
      };
    }

    const totalTokens = data.reduce((sum, record) => sum + record.totalTokens, 0);
    const totalCost = data.reduce((sum, record) => sum + record.totalCost, 0);
    const requestCount = data.length;
    const averageCostPerRequest = totalCost / requestCount;

    const byModel = {};
    data.forEach(record => {
      if (!byModel[record.model]) {
        byModel[record.model] = { tokens: 0, cost: 0, requestCount: 0 };
      }
      byModel[record.model].tokens += record.totalTokens;
      byModel[record.model].cost += record.totalCost;
      byModel[record.model].requestCount++;
    });

    Object.keys(byModel).forEach(model => {
      byModel[model].percentage = (byModel[model].tokens / totalTokens * 100).toFixed(1);
    });

    return {
      totalTokens,
      totalCost,
      requestCount,
      averageCostPerRequest: averageCostPerRequest.toFixed(6),
      byModel
    };
  }

  // 打印控制台报告
  printConsoleReport(summary) {
    console.log('📊 大模型流量计报告');
    console.log('='.repeat(50));
    
    console.log('📈 总体统计:');
    console.log('   总 Tokens: ' + summary.totalTokens.toLocaleString());
    console.log('   总成本：$' + summary.totalCost.toFixed(6));
    console.log('   请求次数：' + summary.requestCount);
    console.log('   平均每次成本：$' + summary.averageCostPerRequest);
    console.log('');

    if (Object.keys(summary.byModel).length > 0) {
      console.log('🔍 按模型分布:');
      const models = Object.entries(summary.byModel);
      models.forEach(function(entry) {
        const model = entry[0];
        const stats = entry[1];
        console.log('   ' + model + ': ' + stats.tokens.toLocaleString() + ' tokens, $' + stats.cost.toFixed(6) + ' (' + stats.percentage + '%)');
      });
      console.log('');
    } else {
      console.log('📝 暂无数据记录 - 监控已就绪，等待模型调用...');
      console.log('');
    }
  }
}

// 主函数
async function generateReport(options) {
  console.log('📊 开始生成大模型流量计报告...');
  
  try {
    const reportGenerator = new ReportGenerator();
    const data = await reportGenerator.getDataForPeriod(options.period);
    console.log('📋 获取到 ' + data.length + ' 条记录\n');
    
    const summary = reportGenerator.generateSummary(data);
    reportGenerator.printConsoleReport(summary);
    
    if (options.model) {
      const modelData = data.filter(record => record.model === options.model);
      console.log('\n🔍 模型筛选结果：' + options.model);
      console.log('   记录数量：' + modelData.length);
      console.log('   总 Tokens: ' + modelData.reduce((sum, r) => sum + r.totalTokens, 0).toLocaleString());
      console.log('   总成本：$' + modelData.reduce((sum, r) => sum + r.totalCost, 0).toFixed(6));
    }
    
  } catch (error) {
    console.error('❌ 生成报告失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-report')
  .description('生成大模型流量计报告')
  .requiredOption('-p, --period <period>', '统计周期：today/week/month/year 或 YYYY-MM-DD')
  .option('-m, --model <model>', '按模型筛选')
  .action((options) => {
    generateReport(options);
  });

program.parse();
