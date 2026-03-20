#!/usr/bin/env node

/**
 * 异常检测脚本
 * 检测大模型流量计中的异常情况
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');

class AnomalyDetector {
  constructor() {
    this.storageManager = require(path.join(__dirname, '../lib/storage-manager.js'));
    this.alertConfig = JSON.parse(fs.readFileSync(
      path.join(__dirname, '../config/alerts.json'), 'utf8'
    ));
    this.modelPrices = JSON.parse(fs.readFileSync(
      path.join(__dirname, '../config/model-prices.json'), 'utf8'
    ));
  }

  // 检测成本异常
  async detectCostAnomalies(timeRange = 24) {
    console.log(`🔍 检测最近 ${timeRange} 小时的成本异常...`);
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - timeRange * 60 * 60 * 1000);
    const data = await this.storageManager.queryByDateRange(startDate, endDate);
    
    if (data.length === 0) {
      console.log('✅ 未检测到异常：无数据');
      return [];
    }

    const anomalies = [];

    // 检测单次调用成本异常
    const costPerRequestThreshold = this.alertConfig.alertThresholds.costPerRequest;
    data.forEach(record => {
      if (record.totalCost > costPerRequestThreshold) {
        anomalies.push({
          type: 'high_cost_request',
          level: 'warning',
          timestamp: record.timestamp,
          model: record.model,
          cost: record.totalCost,
          threshold: costPerRequestThreshold,
          message: `单次调用成本过高：${record.model} 调用成本 $${record.totalCost.toFixed(6)}`
        });
      }
    });

    // 检测成本波动异常
    const costVariance = this.calculateCostVariance(data);
    if (costVariance > this.alertConfig.alertThresholds.costVariance) {
      anomalies.push({
        type: 'cost_variance',
        level: 'critical',
        costVariance: costVariance,
        message: `成本波动异常：方差 ${costVariance.toFixed(4)}`
      });
    }

    return anomalies;
  }

  // 计算成本方差
  calculateCostVariance(data) {
    if (data.length < 2) return 0;
    
    const costs = data.map(record => record.totalCost);
    const mean = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
    const variance = costs.reduce((sum, cost) => sum + Math.pow(cost - mean, 2), 0) / costs.length;
    
    return variance / mean; // 变异系数
  }

  // 检测使用量激增
  async detectUsageSpikes(timeRange = 24) {
    console.log(`📈 检测最近 ${timeRange} 小时的使用量激增...`);
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - timeRange * 60 * 60 * 1000);
    const previousStartDate = new Date(startDate.getTime() - timeRange * 60 * 60 * 1000);
    
    const currentData = await this.storageManager.queryByDateRange(startDate, endDate);
    const previousData = await this.storageManager.queryByDateRange(previousStartDate, startDate);
    
    const anomalies = [];

    if (previousData.length > 0) {
      const currentTokens = currentData.reduce((sum, record) => sum + record.totalTokens, 0);
      const previousTokens = previousData.reduce((sum, record) => sum + record.totalTokens, 0);
      
      if (previousTokens > 0) {
        const growthRate = (currentTokens - previousTokens) / previousTokens;
        
        if (growthRate > this.alertConfig.alertThresholds.usageSpike) {
          anomalies.push({
            type: 'usage_spike',
            level: 'warning',
            growthRate: growthRate,
            currentTokens: currentTokens,
            previousTokens: previousTokens,
            message: `使用量激增：增长 ${(growthRate * 100).toFixed(1)}%`
          });
        }
      }
    }

    return anomalies;
  }

  // 检测token效率异常
  async detectEfficiencyAnomalies() {
    console.log('⚡ 检测Token效率异常...');
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
    const data = await this.storageManager.queryByDateRange(startDate, endDate);
    
    const anomalies = [];
    const efficiencyThreshold = this.alertConfig.alertThresholds.tokenEfficiency;

    // 按模型分组计算效率
    const modelStats = {};
    data.forEach(record => {
      if (!modelStats[record.model]) {
        modelStats[record.model] = {
          promptTokens: 0,
          completionTokens: 0,
          requests: 0
        };
      }
      modelStats[record.model].promptTokens += record.promptTokens;
      modelStats[record.model].completionTokens += record.completionTokens;
      modelStats[record.model].requests++;
    });

    // 检查效率异常
    Object.entries(modelStats).forEach(([model, stats]) => {
      if (stats.promptTokens > 0) {
        const efficiency = stats.completionTokens / stats.promptTokens;
        
        if (efficiency < efficiencyThreshold) {
          anomalies.push({
            type: 'low_efficiency',
            level: 'info',
            model: model,
            efficiency: efficiency,
            threshold: efficiencyThreshold,
            message: `Token效率过低：${model} 效率 ${(efficiency * 100).toFixed(1)}%`
          });
        }
      }
    });

    return anomalies;
  }

  // 检测价格不匹配
  async detectPriceMismatches() {
    console.log('💰 检测价格不匹配...');
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
    const data = await this.storageManager.queryByDateRange(startDate, endDate);
    
    const anomalies = [];

    data.forEach(record => {
      const expectedPrice = this.modelPrices.models[record.model] || this.modelPrices.default;
      if (expectedPrice) {
        const expectedCost = (record.totalTokens * expectedPrice) / 1000;
        const costDiff = Math.abs(record.totalCost - expectedCost);
        
        if (costDiff > 0.001) { // 允许微小误差
          anomalies.push({
            type: 'price_mismatch',
            level: 'critical',
            model: record.model,
            expectedCost: expectedCost,
            actualCost: record.totalCost,
            difference: costDiff,
            message: `价格不匹配：${record.model} 预期 $${expectedCost.toFixed(6)}，实际 $${record.totalCost.toFixed(6)}`
          });
        }
      }
    });

    return anomalies;
  }

  // 检测模型切换机会
  async detectModelSwitchOpportunities() {
    console.log('🔄 检测模型切换机会...');
    
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    const data = await this.storageManager.queryByDateRange(startDate, endDate);
    
    const opportunities = [];

    // 按模型和使用量分析
    const modelStats = {};
    data.forEach(record => {
      if (!modelStats[record.model]) {
        modelStats[record.model] = {
          tokens: 0,
          cost: 0,
          requests: 0
        };
      }
      modelStats[record.model].tokens += record.totalTokens;
      modelStats[record.model].cost += record.totalCost;
      modelStats[record.model].requests++;
    });

    // 分析切换机会
    Object.entries(modelStats).forEach(([model, stats]) => {
      if (stats.tokens > 10000) { // 只分析使用量较大的模型
        const avgCostPerToken = stats.cost / stats.tokens;
        const cheaperAlternatives = [];
        
        Object.entries(this.modelPrices.models).forEach(([altModel, altPrice]) => {
          if (altModel !== model && altPrice < avgCostPerToken * 1000) {
            cheaperAlternatives.push({
              model: altModel,
              price: altPrice,
              savings: ((avgCostPerToken * 1000 - altPrice) / altPrice * 100).toFixed(1)
            });
          }
        });

        if (cheaperAlternatives.length > 0) {
          opportunities.push({
            type: 'model_switch',
            currentModel: model,
            currentCost: avgCostPerToken * 1000,
            alternatives: cheaperAlternatives,
            message: `可考虑切换到更经济的模型: ${cheaperAlternatives.map(a => `${a.model} (节省${a.savings}%)`).join(', ')}`
          });
        }
      }
    });

    return opportunities;
  }

  // 运行所有检测
  async runAllDetections() {
    console.log('🚀 开始运行异常检测...');
    console.log('=' .repeat(50));
    
    const results = {
      timestamp: new Date().toISOString(),
      costAnomalies: await this.detectCostAnomalies(),
      usageSpikes: await this.detectUsageSpikes(),
      efficiencyAnomalies: await this.detectEfficiencyAnomalies(),
      priceMismatches: await this.detectPriceMismatches(),
      modelSwitchOpportunities: await this.detectModelSwitchOpportunities()
    };

    // 统计结果
    const totalIssues = [
      results.costAnomalies,
      results.usageSpikes,
      results.efficiencyAnomalies,
      results.priceMismatches
    ].reduce((sum, arr) => sum + arr.length, 0);

    console.log('=' .repeat(50));
    console.log(`📊 检测结果汇总:`);
    console.log(`   🔴 严重问题: ${results.priceMismatches.length}`);
    console.log(`   🟡 警告问题: ${results.costAnomalies.length + results.usageSpikes.length}`);
    console.log(`   🟢 效率问题: ${results.efficiencyAnomalies.length}`);
    console.log(`   💡 优化机会: ${results.modelSwitchOpportunities.length}`);
    console.log(`   📋 总计: ${totalIssues} 个问题`);
    console.log('');

    // 发送通知
    if (totalIssues > 0) {
      await this.sendNotifications(results);
    }

    return results;
  }

  // 发送通知
  async sendNotifications(results) {
    const { feishu_im_user_message } = require('@openclaw/feishu');
    
    const criticalIssues = results.priceMismatches.length;
    const warningIssues = results.costAnomalies.length + results.usageSpikes.length;
    
    if (criticalIssues > 0 || warningIssues > 0) {
      const message = {
        type: 'text',
        content: `⚠️ 大模型流量计异常检测报告

🔴 严重问题: ${criticalIssues}
🟡 警告问题: ${warningIssues}
🟢 效率问题: ${results.efficiencyAnomalies.length}
💡 优化机会: ${results.modelSwitchOpportunities.length}

请查看详细报告：node scripts/report.js --period today --format detailed`
      };

      try {
        await feishu_im_user_message.send({
          receive_id_type: 'open_id',
          receive_id: this.alertConfig.notificationConfig.feishu.userId,
          msg_type: 'text',
          content: JSON.stringify(message)
        });
        console.log('📱 异常通知已发送到飞书');
      } catch (error) {
        console.error('❌ 发送通知失败:', error.message);
      }
    }
  }
}

// 主函数
async function detectAnomalies(options) {
  try {
    const detector = new AnomalyDetector();
    
    if (options.all) {
      return await detector.runAllDetections();
    }

    // 运行指定检测
    const results = {};
    
    if (options.cost) {
      results.costAnomalies = await detector.detectCostAnomalies(options.timeRange);
    }
    
    if (options.usage) {
      results.usageSpikes = await detector.detectUsageSpikes(options.timeRange);
    }
    
    if (options.efficiency) {
      results.efficiencyAnomalies = await detector.detectEfficiencyAnomalies();
    }
    
    if (options.price) {
      results.priceMismatches = await detector.detectPriceMismatches();
    }
    
    if (options.optimization) {
      results.modelSwitchOpportunities = await detector.detectModelSwitchOpportunities();
    }

    console.log('✅ 异常检测完成');
    return results;
    
  } catch (error) {
    console.error('❌ 异常检测失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-detect')
  .description('运行异常检测')
  .option('--all', '运行所有检测')
  .option('--cost', '检测成本异常')
  .option('--usage', '检测使用量激增')
  .option('--efficiency', '检测效率异常')
  .option('--price', '检测价格不匹配')
  .option('--optimization', '检测优化机会')
  .option('--time-range <hours>', '时间范围(小时)', '24')
  .option('--notify', '发送通知')
  .action((options) => {
    detectAnomalies(options);
  });

program.parse();